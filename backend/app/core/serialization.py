from __future__ import annotations

import math
from datetime import date, datetime
from decimal import Decimal
from enum import Enum
from pathlib import Path
from typing import Any


def json_safe(value: Any) -> Any:
    if value is None or isinstance(value, (str, bool)):
        return value
    if isinstance(value, Enum):
        return json_safe(value.value)
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (Decimal, Path)):
        return str(value)
    if isinstance(value, int):
        return int(value)
    if isinstance(value, float):
        return None if not math.isfinite(value) else 0.0 if value == 0 else value
    if hasattr(value, "item"):
        try:
            scalar = value.item()
        except (ValueError, TypeError):
            scalar = value
        if scalar is not value:
            return json_safe(scalar)
    if hasattr(value, "tolist"):
        return json_safe(value.tolist())
    if isinstance(value, dict):
        return {str(key): json_safe(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [json_safe(item) for item in value]
    if hasattr(value, "model_dump"):
        return json_safe(value.model_dump())
    if hasattr(value, "xyxy") and hasattr(value, "conf"):
        return {"boxes": json_safe(value.xyxy), "confidence": json_safe(value.conf), "classes": json_safe(getattr(value, "cls", []))}
    return str(value)
