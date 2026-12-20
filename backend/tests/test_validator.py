"""Unit tests for Python rule validation and verbatim evidence quote checking."""

import pytest

from app.schemas import (
    GeminiAssumption,
    GeminiBriefOutput,
    GeminiClientQuestion,
    GeminiConfirmedRequirement,
    GeminiDeliverable,
    GeminiMissingDecision,
    GeminiUnclearItem,
)
from app.validator import find_exact_quote, validate_and_transform_output


SAMPLE_REQUEST = (
    "We need a mobile app for booking neighborhood dog walkers. "
    "It should feel super modern and fast. Users must be able to pay with Stripe "
    "and see live GPS walks. Need it launched ASAP."
)


def test_find_exact_quote_matches_verbatim():
    quote = "pay with Stripe"
    assert find_exact_quote(quote, SAMPLE_REQUEST) == "pay with Stripe"


def test_find_exact_quote_strips_outer_whitespace_if_verbatim():
    quote = "  live GPS walks.  "
    assert find_exact_quote(quote, SAMPLE_REQUEST) == "live GPS walks."


def test_find_exact_quote_rejects_paraphrase_or_too_short():
    assert find_exact_quote("Stripe payments", SAMPLE_REQUEST) is None
    assert find_exact_quote("Pay With Stripe", SAMPLE_REQUEST) is None  # case mismatch
    assert find_exact_quote("a", SAMPLE_REQUEST) is None
    assert find_exact_quote("..", SAMPLE_REQUEST) is None
    assert find_exact_quote("", SAMPLE_REQUEST) is None


def test_validate_and_transform_output_quarantines_unsupported_quotes():
    raw = GeminiBriefOutput(
        title="Dog Walker Booking App",
        objective="Build a mobile app for booking dog walkers with Stripe payments and GPS tracking.",
        confirmed_requirements=[
            GeminiConfirmedRequirement(
                text="Stripe payment integration",
                evidence_quote="pay with Stripe",
            ),
            GeminiConfirmedRequirement(
                text="SOC2 compliance required",
                evidence_quote="must be SOC2 certified",  # fabricated!
            ),
        ],
        unclear_items=[
            GeminiUnclearItem(
                text="Vague timeline",
                evidence_quote="launched ASAP",
                reason="ASAP does not specify a target launch date.",
            ),
            GeminiUnclearItem(
                text="Budget contradiction",
                evidence_quote="cheap enterprise app",  # fabricated!
                reason="Not in source.",
            ),
        ],
        missing_decisions=[
            GeminiMissingDecision(
                topic="Target Platforms",
                reason="iOS, Android, or cross-platform is not specified.",
            )
        ],
        assumptions=[GeminiAssumption(text="Single currency (USD) assumed unless specified.")],
        deliverables=[GeminiDeliverable(text="Stripe checkout integration")],
        client_questions=[
            GeminiClientQuestion(
                question="What is your target launch date?",
                priority="High",
                related_topic="Timeline",
            )
        ],
    )

    result, failed_quotes = validate_and_transform_output(
        raw, original_request=SAMPLE_REQUEST, model_used="gemini-2.5-flash", retried=False
    )

    assert len(result.confirmed_requirements) == 1
    assert result.confirmed_requirements[0].text == "Stripe payment integration"
    assert result.confirmed_requirements[0].origin == "source_verified"

    assert len(result.unclear_items) == 1
    assert result.unclear_items[0].evidence_quote == "launched ASAP"

    assert len(result.unverified_findings) == 2
    assert {u.claimed_quote for u in result.unverified_findings} == {
        "must be SOC2 certified",
        "cheap enterprise app",
    }
    assert failed_quotes == ["must be SOC2 certified", "cheap enterprise app"]

    assert result.deliverables[0].checked is False
    assert result.deliverables[0].is_proposed is True
    assert result.missing_decisions[0].is_proposed is True
    assert result.client_questions[0].is_proposed is True
    assert result.analysis_meta is not None
    assert result.analysis_meta.validated_quotes_count == 2
    assert result.analysis_meta.unverified_quotes_count == 2


def test_validate_rejects_empty_title_or_objective():
    raw = GeminiBriefOutput(
        title="   ",
        objective="Valid objective.",
    )
    with pytest.raises(ValueError, match="non-empty title"):
        validate_and_transform_output(raw, SAMPLE_REQUEST, "gemini-2.5-flash")
