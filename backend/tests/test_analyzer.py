"""Unit tests for BriefAnalyzer using a mocked Gemini client (no live API key needed)."""

from types import SimpleNamespace
from unittest.mock import MagicMock

import httpx
import pytest
from google.genai import errors as genai_errors

from app.analyzer import AnalysisError, BriefAnalyzer
from app.config import Settings
from app.schemas import (
    GeminiBriefOutput,
    GeminiClientQuestion,
    GeminiConfirmedRequirement,
    GeminiDeliverable,
    GeminiMissingDecision,
    GeminiUnclearItem,
)

SAMPLE_TEXT = (
    "Build an inventory dashboard for our 3 retail stores with CSV export. "
    "Needs to be super fast and ready next week, though we also want full SAP ERP integration."
)


def _make_settings(**overrides) -> Settings:
    defaults = {
        "GEMINI_API_KEY": "test-fake-key",
        "GEMINI_MODEL": "gemini-2.5-flash",
        "ALLOWED_ORIGINS": "http://localhost:5173",
        "REQUEST_TIMEOUT_SECONDS": 5,
        "MAX_OUTPUT_TOKENS": 2048,
    }
    defaults.update(overrides)
    return Settings(**defaults)


def _valid_gemini_output() -> GeminiBriefOutput:
    return GeminiBriefOutput(
        title="Retail Inventory Dashboard",
        objective="Create an inventory dashboard supporting 3 retail stores and CSV export.",
        confirmed_requirements=[
            GeminiConfirmedRequirement(
                text="Support 3 retail stores",
                evidence_quote="3 retail stores",
            ),
            GeminiConfirmedRequirement(
                text="CSV export functionality",
                evidence_quote="CSV export",
            ),
        ],
        unclear_items=[
            GeminiUnclearItem(
                text="Potentially conflicting timeline and ERP integration",
                evidence_quote="ready next week, though we also want full SAP ERP integration",
                reason="Full SAP ERP integration typically conflicts with a 1-week timeline.",
            )
        ],
        missing_decisions=[
            GeminiMissingDecision(
                topic="SAP Version & API Access",
                reason="No details on SAP edition or available APIs.",
            )
        ],
        deliverables=[GeminiDeliverable(text="Inventory dashboard with CSV export")],
        client_questions=[
            GeminiClientQuestion(
                question="Is SAP integration required for next week's launch or for Phase 2?",
                priority="High",
                related_topic="Scope & Timeline",
            )
        ],
    )


@pytest.mark.anyio
async def test_analyzer_success_without_retry():
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=_valid_gemini_output(),
        text=None,
    )
    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)
    result = await analyzer.analyze(SAMPLE_TEXT)

    assert mock_client.models.generate_content.call_count == 1
    assert result.original_request == SAMPLE_TEXT
    assert result.title == "Retail Inventory Dashboard"
    assert len(result.confirmed_requirements) == 2
    assert len(result.unverified_findings) == 0
    assert result.analysis_meta.retried is False


@pytest.mark.anyio
async def test_analyzer_retries_once_on_bad_quote_and_succeeds():
    bad_output = _valid_gemini_output()
    bad_output.confirmed_requirements[0].evidence_quote = "paraphrased store count"

    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        SimpleNamespace(parsed=bad_output, text=None),
        SimpleNamespace(parsed=_valid_gemini_output(), text=None),
    ]
    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)
    result = await analyzer.analyze(SAMPLE_TEXT)

    assert mock_client.models.generate_content.call_count == 2
    assert len(result.confirmed_requirements) == 2
    assert len(result.unverified_findings) == 0
    assert result.analysis_meta.retried is True


@pytest.mark.anyio
async def test_analyzer_quarantines_after_second_bad_quote():
    bad_output = _valid_gemini_output()
    bad_output.confirmed_requirements[0].evidence_quote = "invented quote"

    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        SimpleNamespace(parsed=bad_output, text=None),
        SimpleNamespace(parsed=bad_output, text=None),
    ]
    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)
    result = await analyzer.analyze(SAMPLE_TEXT)

    assert mock_client.models.generate_content.call_count == 2
    assert len(result.confirmed_requirements) == 1
    assert len(result.unverified_findings) == 1
    assert result.unverified_findings[0].claimed_quote == "invented quote"


@pytest.mark.anyio
async def test_analyzer_raises_502_after_invalid_json_retry():
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = [
        SimpleNamespace(parsed=None, text="not-json"),
        SimpleNamespace(parsed=None, text="{invalid"),
    ]
    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)

    with pytest.raises(AnalysisError) as exc_info:
        await analyzer.analyze(SAMPLE_TEXT)

    assert exc_info.value.status_code == 502
    assert exc_info.value.code == "INVALID_AI_OUTPUT"


@pytest.mark.anyio
async def test_analyzer_missing_api_key_returns_503():
    analyzer = BriefAnalyzer(settings=_make_settings(GEMINI_API_KEY=""), client=None)

    with pytest.raises(AnalysisError) as exc_info:
        await analyzer.analyze(SAMPLE_TEXT)

    assert exc_info.value.status_code == 503
    assert exc_info.value.code == "AI_NOT_CONFIGURED"


@pytest.mark.anyio
async def test_analyzer_maps_rate_limit_to_429():
    mock_client = MagicMock()
    api_err = genai_errors.APIError(
        429,
        httpx.Response(429, json={"error": {"message": "Quota exceeded"}}),
    )
    mock_client.models.generate_content.side_effect = api_err

    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)
    with pytest.raises(AnalysisError) as exc_info:
        await analyzer.analyze(SAMPLE_TEXT)

    assert exc_info.value.status_code == 429
    assert exc_info.value.code == "RATE_LIMITED"


@pytest.mark.anyio
async def test_analyzer_maps_auth_and_upstream_errors():
    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = genai_errors.APIError(
        403,
        httpx.Response(403, json={"error": {"message": "API key invalid"}}),
    )

    analyzer = BriefAnalyzer(settings=_make_settings(), client=mock_client)
    with pytest.raises(AnalysisError) as exc_info:
        await analyzer.analyze(SAMPLE_TEXT)

    assert exc_info.value.status_code == 502
    assert exc_info.value.code == "PROVIDER_AUTH_ERROR"


@pytest.mark.anyio
async def test_analyzer_maps_timeout_to_504():
    import time

    def slow_generate(**kwargs):
        time.sleep(0.3)
        return SimpleNamespace(parsed=_valid_gemini_output(), text=None)

    mock_client = MagicMock()
    mock_client.models.generate_content.side_effect = slow_generate

    analyzer = BriefAnalyzer(
        settings=_make_settings(REQUEST_TIMEOUT_SECONDS=0.05),
        client=mock_client,
    )
    with pytest.raises(AnalysisError) as exc_info:
        await analyzer.analyze(SAMPLE_TEXT)

    assert exc_info.value.status_code == 504
    assert exc_info.value.code == "PROVIDER_TIMEOUT"


@pytest.mark.anyio
async def test_analyzer_falls_back_on_503_spike():
    mock_client = MagicMock()
    err_503 = genai_errors.APIError(
        503,
        httpx.Response(503, json={"error": {"message": "Model overloaded"}}),
    )
    mock_client.models.generate_content.side_effect = [
        err_503,
        SimpleNamespace(parsed=_valid_gemini_output(), text=None),
    ]

    analyzer = BriefAnalyzer(
        settings=_make_settings(
            GEMINI_MODEL="gemini-3.5-flash-lite",
            GEMINI_FALLBACK_MODELS="gemini-3.1-flash-lite",
        ),
        client=mock_client,
    )
    result = await analyzer.analyze(SAMPLE_TEXT)

    assert mock_client.models.generate_content.call_count == 2
    assert result.analysis_meta.model_used == "gemini-3.1-flash-lite"
