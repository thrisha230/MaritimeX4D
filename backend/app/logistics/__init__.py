"""Maritime Logistics domain contract."""

DOMAIN_NAME = "logistics"
API_PREFIX = "/api/v1/logistics"
PREDICTIVE_TASKS = ("eta", "historical_delay", "congestion")
OPERATIONAL_TASKS = (
    "delay_action",
    "berth_allocation",
    "berth_simulation",
    "collision_assessment",
    "collision_avoidance",
    "route_optimization",
    "decision_support",
    "operational_plan",
)

__all__ = ["API_PREFIX", "DOMAIN_NAME", "OPERATIONAL_TASKS", "PREDICTIVE_TASKS"]
