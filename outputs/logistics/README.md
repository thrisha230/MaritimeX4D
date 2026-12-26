# Maritime Logistics training outputs

Generated on 2026-10-07 by:

```powershell
python -m scripts.export_latest_colab_logistics_models --task all
```

Each task directory contains held-out `predictions.csv` and `metrics.json`. Evaluation uses `GroupShuffleSplit` by MMSI (`test_size=0.20`, `random_state=42`) so the same vessel group does not appear in both train and test partitions.

The corresponding hash-bound model, metadata, feature order, and metrics are under `backend/model_artifacts/logistics/latest_colab/{task}`.

`notebook_saved_run/` contains 122 decoded outputs from 31 executed cells in the supplied Logistics notebook (starting at cell 14). Its manifest records the source notebook SHA-256 and explicitly states that extraction did not execute the notebook. This preserves the original Colab evidence separately from the fresh exporter run.

Operational outputs are generated from the approved CSV records by the actual backend services:

- `delay_action/output.json`
- `berth_allocation/output.json`
- `collision_risk/output.json`
- `collision_avoidance/output.json`
- `shortest_route/output.json`
- `safest_route/output.json`
- `best_route/output.json`
- `decision_support/output.json`

Every feature directory contains both `output.json` and `output.csv`. Predictive CSVs contain held-out row predictions; operational CSVs provide a flattened tabular representation of the real result. `FEATURE_INDEX.md` gives the human-readable list, while `manifest.json` links both formats for all 11 features.
