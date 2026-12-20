"""Gemini API client wrapper with structured output, bounded retries, and safe error mapping."""

import asyncio
import json
import logging
from typing import Optional

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import ValidationError

from app.config import Settings
from app.prompts import SYSTEM_INSTRUCTION, build_analysis_prompt, build_retry_prompt
from app.schemas import AnalyzeResponse, GeminiBriefOutput
from app.validator import validate_and_transform_output

logger = logging.getLogger("briefready.analyzer")


class AnalysisError(Exception):
    """Base error raised by the analyzer with safe user-facing detail and HTTP status."""

    def __init__(self, status_code: int, code: str, detail: str):
        super().__init__(detail)
        self.status_code = status_code
        self.code = code
        self.detail = detail


class BriefAnalyzer:
    """Orchestrates Gemini API structured brief generation and Python rule validation."""

    def __init__(self, settings: Settings, client: Optional[genai.Client] = None):
        self.settings = settings
        self._client = client

    def _get_client(self) -> genai.Client:
        if not self.settings.ai_configured and self._client is None:
            raise AnalysisError(
                status_code=503,
                code="AI_NOT_CONFIGURED",
                detail="AI analysis service is not configured on the server (missing GEMINI_API_KEY).",
            )
        if self._client is None:
            timeout_ms = max(1000, int(self.settings.request_timeout_seconds * 1000))
            self._client = genai.Client(
                api_key=self.settings.gemini_api_key.strip(),
                http_options=types.HttpOptions(timeout=timeout_ms),
            )
        return self._client

    def _call_single_model_sync(self, model_name: str, prompt: str) -> GeminiBriefOutput:
        client = self._get_client()
        config = types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            response_mime_type="application/json",
            response_schema=GeminiBriefOutput,
            temperature=0.1,
            max_output_tokens=self.settings.max_output_tokens,
        )

        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
        except genai_errors.APIError as exc:
            status = getattr(exc, "code", None)
            logger.warning("Gemini APIError model=%s status=%s", model_name, status)
            if status == 429:
                raise AnalysisError(
                    status_code=429,
                    code="RATE_LIMITED",
                    detail="AI service rate limit reached. Please wait a moment and try again.",
                ) from exc
            if status in (401, 403):
                raise AnalysisError(
                    status_code=502,
                    code="PROVIDER_AUTH_ERROR",
                    detail="AI service authentication failed. Please check server API key configuration.",
                ) from exc
            if status == 404:
                raise AnalysisError(
                    status_code=502,
                    code="PROVIDER_MODEL_ERROR",
                    detail=f"Configured AI model '{model_name}' is unavailable. Update GEMINI_MODEL on the server.",
                ) from exc
            if status == 503:
                raise AnalysisError(
                    status_code=503,
                    code="PROVIDER_UNAVAILABLE",
                    detail="AI service is temporarily overloaded or unavailable. Please retry in a moment.",
                ) from exc
            raise AnalysisError(
                status_code=502,
                code="PROVIDER_ERROR",
                detail="AI analysis provider returned an error. Please retry.",
            ) from exc
        except Exception as exc:
            # Never leak raw exception or API keys in user-facing messages
            logger.warning("Unexpected provider exception type=%s", type(exc).__name__)
            raise AnalysisError(
                status_code=502,
                code="PROVIDER_ERROR",
                detail="AI analysis provider is temporarily unavailable. Please retry.",
            ) from exc

        parsed = getattr(response, "parsed", None)
        if isinstance(parsed, GeminiBriefOutput):
            return parsed

        raw_text = getattr(response, "text", None)
        if not raw_text:
            raise ValueError("Empty response received from AI model.")

        data = json.loads(raw_text)
        return GeminiBriefOutput.model_validate(data)

    def _call_gemini_sync(self, prompt: str) -> tuple[GeminiBriefOutput, str]:
        candidate_models = [self.settings.gemini_model] + self.settings.fallback_models
        last_exc: Optional[AnalysisError] = None
        for idx, model_name in enumerate(candidate_models):
            try:
                return self._call_single_model_sync(model_name, prompt), model_name
            except AnalysisError as exc:
                last_exc = exc
                # Only fall back to secondary models on 503 (temporary model demand spike)
                if exc.status_code == 503 and idx < len(candidate_models) - 1:
                    logger.info("Model %s returned 503; trying fallback model.", model_name)
                    continue
                raise
        assert last_exc is not None
        raise last_exc

    async def _invoke_with_timeout(self, prompt: str) -> tuple[GeminiBriefOutput, str]:
        try:
            return await asyncio.wait_for(
                asyncio.to_thread(self._call_gemini_sync, prompt),
                timeout=self.settings.request_timeout_seconds,
            )
        except asyncio.TimeoutError as exc:
            raise AnalysisError(
                status_code=504,
                code="PROVIDER_TIMEOUT",
                detail="AI analysis timed out. Please retry with a shorter request or try again shortly.",
            ) from exc

    async def analyze(self, request_text: str) -> AnalyzeResponse:
        """
        Analyze `request_text` via Gemini, validate schema & quotes, and retry at most once.
        """
        prompt = build_analysis_prompt(request_text)
        retried = False
        last_validation_error: Optional[Exception] = None
        raw_output: Optional[GeminiBriefOutput] = None
        model_used = self.settings.gemini_model

        # First attempt
        try:
            raw_output, model_used = await self._invoke_with_timeout(prompt)
            validated, failed_quotes = validate_and_transform_output(
                raw_output,
                original_request=request_text,
                model_used=model_used,
                retried=False,
            )
            if not failed_quotes:
                return validated
        except (ValidationError, ValueError, json.JSONDecodeError) as exc:
            last_validation_error = exc
            failed_quotes = []

        # Retry at most once on invalid schema OR unverified quotes
        retried = True
        retry_prompt = (
            build_retry_prompt(request_text, failed_quotes)
            if failed_quotes
            else (
                "Your previous response did not satisfy the required JSON schema or had empty fields. "
                + build_analysis_prompt(request_text)
            )
        )

        try:
            raw_output, model_used = await self._invoke_with_timeout(retry_prompt)
            validated, _ = validate_and_transform_output(
                raw_output,
                original_request=request_text,
                model_used=model_used,
                retried=retried,
            )
            return validated
        except (ValidationError, ValueError, json.JSONDecodeError) as exc:
            logger.warning(
                "AI output validation failed after retry (%s; prior=%s)",
                type(exc).__name__,
                type(last_validation_error).__name__ if last_validation_error else "none",
            )
            raise AnalysisError(
                status_code=502,
                code="INVALID_AI_OUTPUT",
                detail="AI returned an invalid brief structure after retry. Please try again.",
            ) from exc
