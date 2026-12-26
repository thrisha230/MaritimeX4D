# Production model artifacts

Validated offline-training exports belong under the versioned model namespaces. Do not copy plots or arbitrary files from `outputs/`.

Logistics ML task directories under `logistics/latest_colab/` must contain exactly one `model.joblib` or `model.cbm`, plus `metadata.json`, `feature_order.json`, and artifact-bound `metrics.json`. Passenger Safety vision tasks must contain exactly one `.pt`, `metadata.json` with the exact class mapping, and artifact-bound `metrics.json`.

Deterministic operational artifacts belong under `logistics/operational/`. They preserve rule-validation evidence and provenance, but are not ML models and must not be registered as model binaries. The collision-risk bundle is sourced from `outputs/logistics/collision_risk/output.json`; it intentionally contains no fabricated classifier.
