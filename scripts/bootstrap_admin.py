"""Interactively create or promote the first MaritimeX SUPER_ADMIN.

The password is read with getpass and never placed in shell history. Run only from a trusted
administrative workstation after applying Alembic migrations.
"""
from __future__ import annotations

import getpass

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.security import hash_password
from backend.app.db.models import Role, User
from backend.app.db.session import get_engine


def main() -> None:
    engine = get_engine()
    if engine is None:
        raise SystemExit("DATABASE_URL is not configured")
    username = input("Administrator username: ").strip()
    password = getpass.getpass("Administrator password (minimum 12 characters): ")
    if len(username) < 3 or len(password) < 12:
        raise SystemExit("Username or password does not meet the minimum length")
    with Session(engine, expire_on_commit=False) as db:
        role = db.scalar(select(Role).where(Role.name == "SUPER_ADMIN"))
        if role is None:
            raise SystemExit("SUPER_ADMIN role is missing; run Alembic upgrade head first")
        user = db.scalar(select(User).where(User.username == username))
        if user is None:
            user = User(username=username, password_hash=hash_password(password), roles=[role])
            db.add(user)
        else:
            user.password_hash = hash_password(password)
            user.is_active = True
            if role not in user.roles:
                user.roles.append(role)
        db.commit()
    print("SUPER_ADMIN identity is ready. No password was logged.")


if __name__ == "__main__":
    main()
