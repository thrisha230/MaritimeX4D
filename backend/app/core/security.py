import base64
import hashlib
import hmac
import os
from datetime import datetime, timedelta, timezone

from jose import JWTError, jwt

from backend.app.core.config import get_settings
from backend.app.core.exceptions import AuthenticationError, DependencyUnavailableError


PBKDF2_ITERATIONS = 600_000


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, PBKDF2_ITERATIONS)
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        scheme, iterations, salt_value, expected_value = encoded.split("$", 3)
        salt, expected = base64.b64decode(salt_value), base64.b64decode(expected_value)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, int(iterations))
        return scheme == "pbkdf2_sha256" and hmac.compare_digest(actual, expected)
    except (ValueError, TypeError):
        return False


def create_access_token(
    subject: str,
    roles: list[str],
    expires_delta: timedelta | None = None,
    *,
    active_role: str | None = None,
) -> str:
    settings = get_settings()
    if not settings.jwt_configured:
        raise DependencyUnavailableError("JWT authentication is not configured", details={"state": "BLOCKED_BY_CONFIGURATION", "required": "JWT_SECRET_KEY"})
    now = datetime.now(timezone.utc)
    expires = now + (expires_delta or timedelta(minutes=settings.access_token_expire_minutes))
    claims = {"sub": subject, "roles": roles, "iat": now, "exp": expires}
    if active_role:
        claims["active_role"] = active_role
    return jwt.encode(claims, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    settings = get_settings()
    if not settings.jwt_configured:
        raise DependencyUnavailableError("JWT authentication is not configured")
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    except JWTError as exc:
        raise AuthenticationError("Invalid or expired access token") from exc
    if not payload.get("sub"):
        raise AuthenticationError("Access token has no subject")
    return payload
