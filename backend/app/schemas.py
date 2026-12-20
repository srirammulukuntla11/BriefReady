"""Pydantic schemas for request validation, AI structured output, and API responses."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, field_validator


MIN_REQUEST_CHARS = 10
MAX_REQUEST_CHARS = 10_000


class AnalyzeRequest(BaseModel):
    """Incoming client request payload."""

    request_text: str = Field(
        ...,
        description="Raw client project request text (10 to 10,000 characters after trimming).",
    )

    @field_validator("request_text")
    @classmethod
    def normalize_and_validate_length(cls, value: str) -> str:
        """Normalize line endings, trim outer whitespace, and enforce length bounds."""
        normalized = value.replace("\r\n", "\n").replace("\r", "\n").strip()
        if len(normalized) < MIN_REQUEST_CHARS:
            raise ValueError(
                f"Project request must be at least {MIN_REQUEST_CHARS} characters long (currently {len(normalized)})."
            )
        if len(normalized) > MAX_REQUEST_CHARS:
            raise ValueError(
                f"Project request must not exceed {MAX_REQUEST_CHARS:,} characters (currently {len(normalized):,})."
            )
        return normalized


# --- Internal Gemini Structured Output Schema ---


class GeminiConfirmedRequirement(BaseModel):
    text: str = Field(..., min_length=1, description="Clear statement of an explicitly stated requirement.")
    evidence_quote: str = Field(
        ...,
        min_length=1,
        description="Exact verbatim substring copied from the client request supporting this requirement.",
    )


class GeminiUnclearItem(BaseModel):
    text: str = Field(..., min_length=1, description="Summary of the ambiguous or contradictory point.")
    evidence_quote: str = Field(
        ...,
        min_length=1,
        description="Exact verbatim substring copied from the client request showing the unclear wording.",
    )
    reason: str = Field(..., min_length=1, description="Why this wording is ambiguous, vague, or contradictory.")


class GeminiMissingDecision(BaseModel):
    topic: str = Field(..., min_length=1, description="Missing decision or unspecified scope area.")
    reason: str = Field(..., min_length=1, description="Why this decision is needed before committing to scope.")


class GeminiAssumption(BaseModel):
    text: str = Field(..., min_length=1, description="Reasonable working assumption flagged for confirmation.")


class GeminiDeliverable(BaseModel):
    text: str = Field(..., min_length=1, description="Proposed deliverable inferred from the request.")


class GeminiClientQuestion(BaseModel):
    question: str = Field(..., min_length=1, description="Specific clarification question for the client.")
    priority: Literal["High", "Medium", "Low"] = Field(
        ..., description="Priority level based on scope/architecture impact."
    )
    related_topic: str = Field(..., min_length=1, description="Topic or gap this question resolves.")


class GeminiBriefOutput(BaseModel):
    """Schema passed to Gemini structured output."""

    title: str = Field(..., min_length=1, description="Concise, descriptive project brief title.")
    objective: str = Field(
        ...,
        min_length=1,
        description="Factual 1-3 sentence summary of the client's stated goal without inventing scope.",
    )
    confirmed_requirements: List[GeminiConfirmedRequirement] = Field(default_factory=list)
    unclear_items: List[GeminiUnclearItem] = Field(default_factory=list)
    missing_decisions: List[GeminiMissingDecision] = Field(default_factory=list)
    assumptions: List[GeminiAssumption] = Field(default_factory=list)
    deliverables: List[GeminiDeliverable] = Field(default_factory=list)
    client_questions: List[GeminiClientQuestion] = Field(default_factory=list)


# --- Public API Response Models ---


class ConfirmedRequirement(BaseModel):
    text: str
    evidence_quote: str
    origin: Literal["source_verified"] = "source_verified"


class UnclearItem(BaseModel):
    text: str
    evidence_quote: str
    reason: str
    origin: Literal["source_verified"] = "source_verified"


class UnverifiedFinding(BaseModel):
    text: str
    claimed_quote: str
    source_category: Literal["confirmed_requirements", "unclear_items"]
    reason: str


class MissingDecision(BaseModel):
    topic: str
    reason: str
    is_proposed: bool = True


class AssumptionItem(BaseModel):
    text: str
    is_proposed: bool = True


class DeliverableItem(BaseModel):
    text: str
    checked: bool = False
    is_proposed: bool = True


class ClientQuestion(BaseModel):
    question: str
    priority: Literal["High", "Medium", "Low"]
    related_topic: str
    is_proposed: bool = True


class AnalysisMeta(BaseModel):
    model_used: str
    validated_quotes_count: int
    unverified_quotes_count: int
    retried: bool = False


class AnalyzeResponse(BaseModel):
    """Validated structured brief returned to the frontend."""

    original_request: str
    title: str
    objective: str
    confirmed_requirements: List[ConfirmedRequirement] = Field(default_factory=list)
    unclear_items: List[UnclearItem] = Field(default_factory=list)
    unverified_findings: List[UnverifiedFinding] = Field(default_factory=list)
    missing_decisions: List[MissingDecision] = Field(default_factory=list)
    assumptions: List[AssumptionItem] = Field(default_factory=list)
    deliverables: List[DeliverableItem] = Field(default_factory=list)
    client_questions: List[ClientQuestion] = Field(default_factory=list)
    analysis_meta: Optional[AnalysisMeta] = None


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "briefready-api"
    ai_configured: bool
    model: str


class ErrorResponse(BaseModel):
    detail: str
    code: str
