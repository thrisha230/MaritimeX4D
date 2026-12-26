from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend.app.core.logging import get_logger


logger = get_logger(__name__)


class DomainError(Exception):
    status_code = 400
    code = "DOMAIN_ERROR"

    def __init__(self, message: str, *, details: dict | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or {}


class ResourceNotFoundError(DomainError):
    status_code, code = 404, "NOT_FOUND"


class DependencyUnavailableError(DomainError):
    status_code, code = 503, "DEPENDENCY_UNAVAILABLE"


class ArtifactUnavailableError(DependencyUnavailableError):
    code = "MODEL_UNAVAILABLE"


class AuthenticationError(DomainError):
    status_code, code = 401, "AUTHENTICATION_FAILED"


class AuthorizationError(DomainError):
    status_code, code = 403, "FORBIDDEN"


def install_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(DomainError)
    async def handle_domain(_: Request, exc: DomainError) -> JSONResponse:
        return JSONResponse(content={"detail": exc.message, "code": exc.code, "details": exc.details}, status_code=exc.status_code, headers={"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None)

    @app.exception_handler(RequestValidationError)
    async def handle_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors = []
        for error in exc.errors():
            errors.append({key: str(value) if key == "ctx" else value for key, value in error.items() if key != "input"})
        return JSONResponse(content={"detail": "Request validation failed", "code": "VALIDATION_ERROR", "errors": errors}, status_code=422)

    @app.exception_handler(Exception)
    async def handle_unexpected(request: Request, exc: Exception) -> JSONResponse:
        logger.error(
            "Unhandled exception during %s %s",
            request.method,
            request.url.path,
            exc_info=(type(exc), exc, exc.__traceback__),
        )
        return JSONResponse(content={"detail": "An unexpected internal error occurred", "code": "INTERNAL_ERROR"}, status_code=500)
