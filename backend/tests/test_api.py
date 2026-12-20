"""FastAPI integration tests covering health, validation, CORS, and mocked AI analysis."""

from fastapi.testclient import TestClient

from app.analyzer import AnalysisError
from app.config import Settings, get_settings
from app.main import app, get_analyzer
from app.schemas import (
    AnalysisMeta,
    AnalyzeResponse,
    ClientQuestion,
    ConfirmedRequirement,
    DeliverableItem,
    MissingDecision,
    UnclearItem,
)

client = TestClient(app)


def test_health_endpoint_no_secret_exposure():
    app.dependency_overrides[get_settings] = lambda: Settings(
        GEMINI_API_KEY="super-secret-value",
        GEMINI_MODEL="gemini-2.5-flash",
    )
    try:
        resp = client.get("/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body == {
            "status": "ok",
            "service": "briefready-api",
            "ai_configured": True,
            "model": "gemini-2.5-flash",
        }
        assert "super-secret-value" not in resp.text
    finally:
        app.dependency_overrides.clear()


def test_analyze_rejects_short_empty_and_oversized_inputs():
    # Whitespace only -> trimmed to 0 chars
    resp_empty = client.post("/api/analyze", json={"request_text": "    \n\t  "})
    assert resp_empty.status_code == 422
    assert resp_empty.json()["code"] == "INPUT_TOO_SHORT"

    # Too short (9 chars)
    resp_short = client.post("/api/analyze", json={"request_text": "Build app"})
    assert resp_short.status_code == 422
    assert resp_short.json()["code"] == "INPUT_TOO_SHORT"

    # Too long (> 10,000 chars)
    resp_long = client.post("/api/analyze", json={"request_text": "x" * 10_001})
    assert resp_long.status_code == 422
    assert resp_long.json()["code"] == "INPUT_TOO_LONG"

    # Missing field
    resp_missing = client.post("/api/analyze", json={})
    assert resp_missing.status_code == 422
    assert resp_missing.json()["code"] == "INPUT_MISSING"


def test_analyze_success_with_mocked_analyzer():
    sample_text = "Build a booking portal for a dental clinic with SMS reminders."

    class FakeAnalyzer:
        async def analyze(self, request_text: str) -> AnalyzeResponse:
            return AnalyzeResponse(
                original_request=request_text,
                title="Dental Clinic Booking Portal",
                objective="Create a booking portal for a dental clinic supporting SMS reminders.",
                confirmed_requirements=[
                    ConfirmedRequirement(
                        text="SMS reminders for appointments",
                        evidence_quote="SMS reminders",
                    )
                ],
                unclear_items=[
                    UnclearItem(
                        text="Booking workflow details unspecified",
                        evidence_quote="booking portal",
                        reason="Does not state whether patients can reschedule/cancel or pick specific dentists.",
                    )
                ],
                missing_decisions=[
                    MissingDecision(
                        topic="SMS Provider & Compliance",
                        reason="HIPAA/patient data rules and SMS gateway (e.g., Twilio) not specified.",
                    )
                ],
                deliverables=[DeliverableItem(text="Patient appointment booking web app")],
                client_questions=[
                    ClientQuestion(
                        question="Should patients be able to select a specific dentist and reschedule online?",
                        priority="High",
                        related_topic="Booking Workflow",
                    )
                ],
                analysis_meta=AnalysisMeta(
                    model_used="gemini-2.5-flash",
                    validated_quotes_count=2,
                    unverified_quotes_count=0,
                    retried=False,
                ),
            )

    app.dependency_overrides[get_analyzer] = lambda: FakeAnalyzer()
    try:
        resp = client.post("/api/analyze", json={"request_text": f"  {sample_text}  "})
        assert resp.status_code == 200
        data = resp.json()
        assert data["original_request"] == sample_text
        assert data["title"] == "Dental Clinic Booking Portal"
        assert data["confirmed_requirements"][0]["evidence_quote"] in data["original_request"]
        assert data["deliverables"][0]["checked"] is False
    finally:
        app.dependency_overrides.clear()


def test_analyze_missing_api_key_returns_503_cleanly():
    class MissingKeyAnalyzer:
        async def analyze(self, request_text: str) -> AnalyzeResponse:
            raise AnalysisError(
                status_code=503,
                code="AI_NOT_CONFIGURED",
                detail="AI analysis service is not configured on the server (missing GEMINI_API_KEY).",
            )

    app.dependency_overrides[get_analyzer] = lambda: MissingKeyAnalyzer()
    try:
        resp = client.post(
            "/api/analyze",
            json={"request_text": "Build an invoice tool for small businesses."},
        )
        assert resp.status_code == 503
        assert resp.json()["code"] == "AI_NOT_CONFIGURED"
        assert "Traceback" not in resp.text
    finally:
        app.dependency_overrides.clear()


def test_cors_allows_configured_local_origin():
    resp = client.options(
        "/api/analyze",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"
