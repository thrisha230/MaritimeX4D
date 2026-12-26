from typing import Annotated

from fastapi import APIRouter, Depends, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from backend.app.auth.rbac import AuthPrincipal, assigned_roles, get_current_user, require_permission
from backend.app.auth.schemas import LoginRequest, RegisterRequest, RoleSwitchRequest, TokenResponse, UserResponse
from backend.app.auth.service import assign_role, authenticate_or_register_email, authenticate_user, register_user
from backend.app.core.config import get_settings
from backend.app.core.exceptions import AuthorizationError
from backend.app.core.security import create_access_token
from backend.app.db.models import User
from backend.app.db.session import get_db


router = APIRouter(prefix="/auth", tags=["authentication"])


def present_user(user: User, active_role: str | None = None) -> UserResponse:
    roles = assigned_roles(user)
    selected_role = active_role or (roles[0] if roles else "VIEWER")
    return UserResponse(
        id=user.id,
        username=user.username,
        is_active=user.is_active,
        roles=roles,
        active_role=selected_role,
    )


def present_token(user: User, active_role: str | None = None) -> TokenResponse:
    settings = get_settings()
    roles = assigned_roles(user)
    if active_role and active_role in roles:
        selected_role = active_role
    elif "CAPTAIN" in roles:
        selected_role = "CAPTAIN"
    elif roles:
        selected_role = roles[0]
    else:
        selected_role = "VIEWER"
    return TokenResponse(
        access_token=create_access_token(user.username, roles, active_role=selected_role),
        expires_in=settings.access_token_expire_minutes * 60,
        active_role=selected_role,
    )


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> UserResponse:
    return present_user(register_user(db, payload.username, payload.password))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = authenticate_or_register_email(db, payload.username, payload.password, payload.role)
    return present_token(user, payload.role)


@router.post(
    "/token",
    response_model=TokenResponse,
    summary="OAuth2 token for Swagger/OpenAPI authorization",
)
def oauth2_token(
    form: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate the OAuth2 form submitted by Swagger's Authorize dialog."""
    return present_token(authenticate_user(db, form.username, form.password))


@router.get("/me", response_model=UserResponse)
def me(principal: AuthPrincipal = Depends(get_current_user)) -> UserResponse:
    return present_user(principal.user, principal.active_role)


@router.post("/switch-role", response_model=TokenResponse)
def switch_role(
    payload: RoleSwitchRequest,
    principal: AuthPrincipal = Depends(get_current_user),
) -> TokenResponse:
    requested_role = payload.role.upper()
    roles = assigned_roles(principal.user)
    if requested_role not in roles:
        raise AuthorizationError(f"Role is not assigned to this user: {requested_role}")
    return present_token(principal.user, requested_role)


@router.put("/users/{username}/roles/{role_name}", response_model=UserResponse)
def grant_role(
    username: str,
    role_name: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("admin")),
) -> UserResponse:
    return present_user(assign_role(db, username, role_name.upper()))
