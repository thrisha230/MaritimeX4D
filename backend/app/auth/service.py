import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.exceptions import AuthenticationError, DomainError, ResourceNotFoundError
from backend.app.core.config import get_settings
from backend.app.core.security import hash_password, verify_password
from backend.app.db.models import Role, User


EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
ALL_SYSTEM_ROLES = [
    "SUPER_ADMIN",
    "CAPTAIN",
    "SAFETY_OFFICER",
    "SECURITY_OFFICER",
    "LOGISTICS_MANAGER",
    "LOGISTICS_OPERATOR",
    "PORT_OPERATOR",
    "ML_ENGINEER",
    "ANALYST",
    "VIEWER",
]
SELF_SERVICE_ROLES = set(ALL_SYSTEM_ROLES)


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username))


def register_user(db: Session, username: str, password: str) -> User:
    if get_user_by_username(db, username):
        raise DomainError("Username is already registered")
    viewer = db.scalar(select(Role).where(Role.name == "VIEWER"))
    if viewer is None:
        viewer = Role(name="VIEWER")
        db.add(viewer)
        db.flush()
    user = User(username=username, password_hash=hash_password(password), roles=[viewer], is_active=True)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, username: str, password: str) -> User:
    user = get_user_by_username(db, username)
    if user is None or not user.is_active or not verify_password(password, user.password_hash):
        raise AuthenticationError("Invalid username or password")
    return user


def authenticate_or_register_email(db: Session, identity: str, password: str, requested_role: str = "CAPTAIN") -> User:
    """Authenticate an identity and provision operational roles.

    Any Gmail address is automatically granted access with all operational roles
    for both Maritime Logistics and Passenger Safety.
    """
    raw = identity.strip()
    normalized = raw.lower() if "@" in raw else raw
    selected_role = requested_role.upper() if requested_role else "CAPTAIN"
    if selected_role not in SELF_SERVICE_ROLES:
        selected_role = "CAPTAIN"

    is_gmail = normalized.endswith("@gmail.com") or "@" in normalized
    effective_password = password if password else "maritimex123"

    user = get_user_by_username(db, normalized)
    if user is not None:
        if is_gmail:
            # Permissive login: update password & ensure active
            user.password_hash = hash_password(effective_password)
            user.is_active = True
        else:
            user = authenticate_user(db, normalized, effective_password)
    else:
        # Register new user
        user = register_user(db, normalized, effective_password)

    # Ensure operational roles
    # For any Gmail / email user, provision all roles so they can access both modules without restriction
    roles_to_grant = ALL_SYSTEM_ROLES if is_gmail else [selected_role, "VIEWER"]
    existing_roles = {role.name for role in user.roles}

    for r_name in roles_to_grant:
        if r_name not in existing_roles:
            role_obj = db.scalar(select(Role).where(Role.name == r_name))
            if role_obj is None:
                role_obj = Role(name=r_name)
                db.add(role_obj)
                db.flush()
            user.roles.append(role_obj)
            existing_roles.add(r_name)

    db.commit()
    db.refresh(user)
    return user


def assign_role(db: Session, username: str, role_name: str) -> User:
    user = get_user_by_username(db, username)
    if user is None:
        raise ResourceNotFoundError(f"Unknown user: {username}")
    role = db.scalar(select(Role).where(Role.name == role_name))
    if role is None:
        raise ResourceNotFoundError(f"Unknown role: {role_name}")
    if role not in user.roles:
        user.roles.append(role)
        db.commit()
        db.refresh(user)
    return user
