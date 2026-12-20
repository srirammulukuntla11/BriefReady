"""Python-based rule validation for inputs, schema invariants, and verbatim evidence quotes."""

from typing import List, Tuple

from app.schemas import (
    AnalysisMeta,
    AnalyzeResponse,
    AssumptionItem,
    ClientQuestion,
    ConfirmedRequirement,
    DeliverableItem,
    GeminiBriefOutput,
    MissingDecision,
    UnclearItem,
    UnverifiedFinding,
)

MIN_QUOTE_LENGTH = 3


def find_exact_quote(quote: str, original_request: str) -> str | None:
    """
    Verify that `quote` is a meaningful verbatim substring of `original_request`.

    Returns the matched verbatim substring if valid, otherwise None.
    """
    if not quote or not original_request:
        return None

    candidate = quote if quote in original_request else quote.strip()
    if len(candidate.strip()) < MIN_QUOTE_LENGTH:
        return None

    if candidate in original_request:
        return candidate

    return None


def validate_and_transform_output(
    raw: GeminiBriefOutput,
    original_request: str,
    model_used: str,
    retried: bool = False,
) -> Tuple[AnalyzeResponse, List[str]]:
    """
    Validate Gemini structured output against `original_request` and build `AnalyzeResponse`.

    Returns:
        (AnalyzeResponse, failed_quotes):
        - Any confirmed or unclear item whose `evidence_quote` is not a verbatim
          substring of `original_request` is moved into `unverified_findings`
          so it is never presented as confirmed/source-verified.
        - `failed_quotes` lists all quotes that failed verbatim verification.
    """
    title = raw.title.strip()
    objective = raw.objective.strip()
    if not title or not objective:
        raise ValueError("Model output must include non-empty title and objective.")

    confirmed_requirements: List[ConfirmedRequirement] = []
    unclear_items: List[UnclearItem] = []
    unverified_findings: List[UnverifiedFinding] = []
    failed_quotes: List[str] = []

    for item in raw.confirmed_requirements:
        text = item.text.strip()
        if not text:
            continue
        matched_quote = find_exact_quote(item.evidence_quote, original_request)
        if matched_quote is not None:
            confirmed_requirements.append(
                ConfirmedRequirement(
                    text=text,
                    evidence_quote=matched_quote,
                    origin="source_verified",
                )
            )
        else:
            failed_quotes.append(item.evidence_quote)
            unverified_findings.append(
                UnverifiedFinding(
                    text=text,
                    claimed_quote=item.evidence_quote.strip(),
                    source_category="confirmed_requirements",
                    reason="Evidence quote could not be verified verbatim in the original request; quarantined as unverified.",
                )
            )

    for item in raw.unclear_items:
        text = item.text.strip()
        reason = item.reason.strip()
        if not text or not reason:
            continue
        matched_quote = find_exact_quote(item.evidence_quote, original_request)
        if matched_quote is not None:
            unclear_items.append(
                UnclearItem(
                    text=text,
                    evidence_quote=matched_quote,
                    reason=reason,
                    origin="source_verified",
                )
            )
        else:
            failed_quotes.append(item.evidence_quote)
            unverified_findings.append(
                UnverifiedFinding(
                    text=text,
                    claimed_quote=item.evidence_quote.strip(),
                    source_category="unclear_items",
                    reason=f"Evidence quote could not be verified verbatim in the original request. Original note: {reason}",
                )
            )

    missing_decisions = [
        MissingDecision(
            topic=item.topic.strip(),
            reason=item.reason.strip(),
            is_proposed=True,
        )
        for item in raw.missing_decisions
        if item.topic.strip() and item.reason.strip()
    ]

    assumptions = [
        AssumptionItem(text=item.text.strip(), is_proposed=True)
        for item in raw.assumptions
        if item.text.strip()
    ]

    deliverables = [
        DeliverableItem(
            text=item.text.strip(),
            checked=False,
            is_proposed=True,
        )
        for item in raw.deliverables
        if item.text.strip()
    ]

    client_questions = [
        ClientQuestion(
            question=item.question.strip(),
            priority=item.priority,
            related_topic=item.related_topic.strip(),
            is_proposed=True,
        )
        for item in raw.client_questions
        if item.question.strip() and item.related_topic.strip()
    ]

    response = AnalyzeResponse(
        original_request=original_request,
        title=title,
        objective=objective,
        confirmed_requirements=confirmed_requirements,
        unclear_items=unclear_items,
        unverified_findings=unverified_findings,
        missing_decisions=missing_decisions,
        assumptions=assumptions,
        deliverables=deliverables,
        client_questions=client_questions,
        analysis_meta=AnalysisMeta(
            model_used=model_used,
            validated_quotes_count=len(confirmed_requirements) + len(unclear_items),
            unverified_quotes_count=len(unverified_findings),
            retried=retried,
        ),
    )
    return response, failed_quotes
