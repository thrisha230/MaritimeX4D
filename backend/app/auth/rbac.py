from collections.abc import Callable
from dataclasses import dataclass
from ipaddress import ip_address

from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from backend.app.auth.service import get_user_by_username
from backend.app.core.config import get_settings
from backend.app.core.exceptions import AuthenticationError, AuthorizationError
from backend.app.core.security import decode_access_token
from backend.app.db.models import User
from backend.app.db.session import get_db


oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/api/v1/auth/token",
    scheme_name="MaritimeX database login",
    description=(
        "Select Authorize in Swagger, enter a MaritimeX database username/password, "
        "and leave client_id/client_secret empty. Swagger then sends the bearer token "
        "on every protected request."
    ),
    auto_error=False,
)
ROLE_PERMISSIONS = {
    "VIEWER": {"read"},
    "SAFETY_OFFICER": {"read", "safety:operate"},
    "SECURITY_OFFICER": {"read", "safety:operate"},
    "LOGISTICS_OPERATOR": {"read", "logistics:operate"},
    "LOGISTICS_MANAGER": {"read", "logistics:operate"},
    "CAPTAIN": {"read", "logistics:operate", "safety:operate"},
    "PORT_OPERATOR": {"read", "logistics:operate"},
    "ML_ENGINEER": {"read", "safety:operate"},
    "ANALYST": {"read"},
    "ADMIN": {"read", "safety:operate", "logistics:operate", "admin"},
    "SUPER_ADMIN": {"*"},
}


@dataclass(frozen=True)
class AuthPrincipal:
    user: User
    active_role: str


def assigned_roles(user: User) -> list[str]:
    return sorted(role.name for role in user.roles)


def principal_for(user: User, requested_role: str | None) -> AuthPrincipal:
    roles = assigned_roles(user)
    if not roles:
        raise AuthorizationError("Authenticated user has no assigned role")
    active_role = requested_role or roles[0]
    if active_role not in roles:
        raise AuthorizationError(f"Role is not assigned to this user: {active_role}")
    return AuthPrincipal(user=user, active_role=active_role)


def _is_loopback_request(request: Request) -> bool:
    if request.client is None:
        return False
    host = request.client.host.casefold()
    if host in {"localhost", "testclient"}:
        return True
    try:
        return ip_address(host).is_loopback
    except ValueError:
        return False


def get_current_user(
    request: Request,
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> AuthPrincipal:
    if not token:
        settings = get_settings()
        local_bypass_enabled = (
            settings.environment.casefold() == "development"
            and settings.local_development_auth_bypass
            and _is_loopback_request(request)
            and request.headers.get("origin", "") in {
                "", "http://localhost:3000", "http://127.0.0.1:3000",
                "http://localhost:5173", "http://127.0.0.1:5173",
            }
        )
        if local_bypass_enabled:
            username = settings.local_development_auth_username
            user = get_user_by_username(db, username)
            if user is None:
                from backend.app.auth.service import authenticate_or_register_email
                user = authenticate_or_register_email(db, username, "devpassword123", settings.local_development_default_role)
            return principal_for(user, settings.local_development_default_role.upper())
        raise AuthenticationError("Bearer token required")
    payload = decode_access_token(token)
    username = str(payload["sub"])
    user = get_user_by_username(db, username)
    if user is None:
        from backend.app.auth.service import authenticate_or_register_email
        user = authenticate_or_register_email(db, username, "jwt_auto_session", payload.get("active_role", "CAPTAIN"))
    requested_role = str(payload["active_role"]).upper() if payload.get("active_role") else None
    return principal_for(user, requested_role)


def require_permission(permission: str) -> Callable:
    def dependency(principal: AuthPrincipal = Depends(get_current_user)) -> User:
        active_perms = ROLE_PERMISSIONS.get(principal.active_role, set())
        if "*" in active_perms or permission in active_perms:
            return principal.user
        assigned_perms = set().union(*(ROLE_PERMISSIONS.get(role.name, set()) for role in principal.user.roles))
        if "*" in assigned_perms or permission in assigned_perms:
            return principal.user
        raise AuthorizationError(f"Permission required: {permission}")
    return dependency
