"""Sanitized application readiness contract."""

HEALTH_API_PATH = "/api/health"
READY_STATES = frozenset({"connected", "available", "ok"})

__all__ = ["HEALTH_API_PATH", "READY_STATES"]
