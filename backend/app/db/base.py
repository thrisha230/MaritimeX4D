from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Declarative root shared by core and both domain model packages."""
