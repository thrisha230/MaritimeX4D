"""Authentication and database-backed RBAC domain."""

AUTH_API_PREFIX = "/api/v1/auth"
SYSTEM_ROLES = frozenset({
    "VIEWER",
    "SAFETY_OFFICER",
    "LOGISTICS_OPERATOR",
    "ADMIN",
    "SUPER_ADMIN",
    "LOGISTICS_MANAGER",
    "CAPTAIN",
    "PORT_OPERATOR",
    "SECURITY_OFFICER",
    "ML_ENGINEER",
    "ANALYST",
})

__all__ = ["AUTH_API_PREFIX", "SYSTEM_ROLES"]
