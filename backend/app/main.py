"""FastAPI entry point for BriefReady backend."""

import logging

from fastapi import Depends, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.analyzer import AnalysisError, BriefAnalyzer
from app.config import Settings, get_settings
from app.schemas import AnalyzeRequest, AnalyzeResponse, ErrorResponse, HealthResponse

# Configure minimal, safe logging (never log raw request bodies or secrets)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("briefready.api")

app = FastAPI(
    title="BriefReady API",
    description="AI-assisted project brief analyzer with verbatim quote verification.",
    version="1.0.0",
)

settings = get_settings()

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


def get_analyzer(app_settings: Settings = Depends(get_settings)) -> BriefAnalyzer:
    """Dependency providing a BriefAnalyzer configured with runtime settings."""
    return BriefAnalyzer(settings=app_settings)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return clean, actionable validation errors without stack traces."""
    errors = exc.errors()
    message = "Invalid request input."
    code = "VALIDATION_ERROR"
    if errors:
        first = errors[0]
        raw_msg = str(first.get("msg", message))
        # Strip Pydantic's "Value error, " prefix for clean UI display
        message = raw_msg.replace("Value error, ", "", 1)
        if "at least" in message:
            code = "INPUT_TOO_SHORT"
        elif "exceed" in message:
            code = "INPUT_TOO_LONG"
        elif first.get("type") == "missing":
            code = "INPUT_MISSING"
            message = "Project request text is required."
    return JSONResponse(
        status_code=422,
        content=ErrorResponse(detail=message, code=code).model_dump(),
    )


@app.exception_handler(AnalysisError)
async def analysis_exception_handler(
    request: Request, exc: AnalysisError
) -> JSONResponse:
    """Map analyzer errors to clean HTTP error responses."""
    return JSONResponse(
        status_code=exc.status_code,
        content=ErrorResponse(detail=exc.detail, code=exc.code).model_dump(),
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catch-all handler ensuring no stack traces or secrets leak to clients."""
    logger.error("Unhandled API exception type=%s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content=ErrorResponse(
            detail="An unexpected server error occurred. Please try again.",
            code="INTERNAL_ERROR",
        ).model_dump(),
    )


@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check(app_settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Health check endpoint reporting service readiness without exposing secrets."""
    return HealthResponse(
        status="ok",
        service="briefready-api",
        ai_configured=app_settings.ai_configured,
        model=app_settings.gemini_model,
    )


@app.post(
    "/api/analyze",
    response_model=AnalyzeResponse,
    responses={
        422: {"model": ErrorResponse},
        429: {"model": ErrorResponse},
        502: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
        504: {"model": ErrorResponse},
    },
    tags=["Analysis"],
)
async def analyze_request(
    payload: AnalyzeRequest,
    analyzer: BriefAnalyzer = Depends(get_analyzer),
) -> AnalyzeResponse:
    """Analyze a client project request and return a validated structured brief."""
    logger.info("Analyzing request chars=%d", len(payload.request_text))
    return await analyzer.analyze(payload.request_text)
