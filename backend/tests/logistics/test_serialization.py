from datetime import datetime, timezone

import numpy as np

from backend.app.core.serialization import json_safe


def test_scientific_values_and_negative_zero_are_json_safe():
    result = json_safe({"integer": np.int64(3), "float": np.float64(-0.0), "nan": np.nan, "inf": np.inf, "at": datetime(2026, 1, 1, tzinfo=timezone.utc)})
    assert result["integer"] == 3
    assert result["float"] == 0.0
    assert str(result["float"]) != "-0.0"
    assert result["nan"] is None and result["inf"] is None
    assert result["at"].startswith("2026-01-01")
