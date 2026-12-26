"""Assign the non-administrative role-switching set to the configured local demo user."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.config import get_settings
from backend.app.db.models import Role, User
from backend.app.db.session import get_engine


DEVELOPMENT_ROLES = {
    "VIEWER",
    "ANALYST",
    "LOGISTICS_MANAGER",
    "CAPTAIN",
    "PORT_OPERATOR",
    "SAFETY_OFFICER",
    "SECURITY_OFFICER",
    "ML_ENGINEER",
}


def main() -> None:
    settings = get_settings()
    if settings.environment.casefold() != "development":
        raise SystemExit("Refusing to configure demo roles outside the development environment")
    if not settings.local_development_auth_bypass:
        raise SystemExit("LOCAL_DEVELOPMENT_AUTH_BYPASS is not enabled")
    username = settings.local_development_auth_username.strip()
    if not username:
        raise SystemExit("LOCAL_DEVELOPMENT_AUTH_USERNAME is not configured")
    engine = get_engine()
    if engine is None:
        raise SystemExit("DATABASE_URL is not configured")

    with Session(engine, expire_on_commit=False) as db:
        user = db.scalar(select(User).where(User.username == username))
        if user is None or not user.is_active:
            raise SystemExit("Configured local development user is missing or inactive")
        roles = list(db.scalars(select(Role).where(Role.name.in_(DEVELOPMENT_ROLES))).all())
        missing = DEVELOPMENT_ROLES.difference(role.name for role in roles)
        if missing:
            raise SystemExit(f"Required roles are missing: {', '.join(sorted(missing))}")
        existing = {role.name for role in user.roles}
        forbidden = {"ADMIN", "SUPER_ADMIN"}.intersection(existing)
        if forbidden:
            raise SystemExit(
                "The demo user has administrative roles; remove them before using local role switching"
            )
        for role in roles:
            if role.name not in existing:
                user.roles.append(role)
        db.commit()
        assigned = sorted(role.name for role in user.roles)
    print(f"Configured {username} with roles: {', '.join(assigned)}")


if __name__ == "__main__":
    main()
