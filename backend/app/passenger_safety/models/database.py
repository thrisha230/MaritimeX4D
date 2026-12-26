"""Compatibility import for the Passenger Safety database package.

New code should import from ``backend.app.passenger_safety.postgresql.models``.
"""

from backend.app.passenger_safety.postgresql.models import *  # noqa: F401,F403
from backend.app.passenger_safety.postgresql.models import __all__
