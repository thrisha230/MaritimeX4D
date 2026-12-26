"""Application logging configuration."""

import logging
from logging.config import dictConfig


def configure_logging(environment: str) -> None:
    """Configure deterministic console logging without exposing request data."""
    level = "DEBUG" if environment.casefold() == "development" else "INFO"
    dictConfig({
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {
            "standard": {
                "format": "%(asctime)s %(levelname)s %(name)s %(message)s",
            },
        },
        "handlers": {
            "console": {
                "class": "logging.StreamHandler",
                "formatter": "standard",
                "level": level,
            },
        },
        "root": {"handlers": ["console"], "level": level},
    })


def get_logger(name: str) -> logging.Logger:
    """Return a consistently named application logger."""
    return logging.getLogger(name)
