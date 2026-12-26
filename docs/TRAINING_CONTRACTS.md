# Audited training contracts

## Evidence boundary

The supplied training notebook is `notebooks/maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb`. The three referenced CSV files are now present unchanged under `backend/data/logistics/raw/`, but serialized Logistics artifacts are still absent. No Passenger Safety notebook or model binary is present. Therefore saved notebook metrics remain historical experiment evidence until a fresh hash-bound export is executed.

## Maritime Logistics

### ETA / transit support

- Task: regression.
- Target: `planned_transit_hours`.
- Production algorithm contract: `CatBoostRegressor`.
- Inputs, in order: `planned_distance_km`, `waypoint_count`, `restricted_zone_count`, `navigational_hazard_count`, `route_conflict_zone_count`, `turning_point_count`, `channel_width_m`, `channel_depth_m`, `queue_wait_hours`, `loading_hours`, `unloading_hours`, `port_service_hours`, `customs_clearance_hours`, `port_congestion_score`, `navigation_complexity_score`, `route_operational_risk_score`, `geopolitical_risk_score`, `seasonal_route_risk`.
- Forbidden inputs: `planned_transit_hours` and target-derived `planned_speed_kmh`.
- Evaluation: MMSI-group-disjoint MAE, RMSE, R², and explicitly named within-2-hours rate.

### Historical delay

- Task: regression.
- Target: `historical_avg_delay_hours`.
- Production algorithm contract: `ExtraTreesRegressor`.
- Inputs, in order: `planned_distance_km`, `queue_wait_hours`, `vessels_waiting`, `berth_occupancy_pct`, `port_service_hours`, `customs_clearance_hours`, `port_congestion_score`, `navigation_complexity_score`, `route_operational_risk_score`, `geopolitical_risk_score`, `seasonal_route_risk`.
- Evaluation: MMSI-group-disjoint MAE, RMSE, R² (including negative values), and explicitly named within-10-hours rate.

### Port congestion

- Task: classification.
- Target: `port_congestion_class`.
- Production algorithm contract: `ExtraTreesClassifier`.
- Inputs, in order: `berth_occupancy_pct`, `vessels_waiting`, `queue_wait_hours`, `historical_port_turnaround_hours`, `loading_hours`, `unloading_hours`, `port_service_hours`, `customs_clearance_hours`, `cargo_handling_capacity_mt_day`, `cargo_handling_required_mt`, `navigation_complexity_score`, `route_operational_risk_score`.
- Explicit leakage exclusion: `port_congestion_score`.
- Evaluation: accuracy, macro precision, macro recall, macro F1, confusion matrix, class distribution.

### Delay Action

The notebook's classifier target was derived from the same input thresholds. It is not an independent outcome and is disabled for production. Runtime uses deterministic `NORMAL`, `MONITOR`, and `HIGH_ACTION` rules. Evaluation terminology is rule consistency, never ML accuracy.

### Operational services

- Berth allocation: depth, length, occupancy, capacity, cargo capacity, queue, and operational-score constraints.
- Collision: deterministic local-tangent-plane CPA/TCPA using relative position and SOG/COG velocity. Negative TCPA is diverging; zero relative velocity is explicit.
- Collision avoidance: recompute CPA/TCPA for every supplied course/speed candidate and rank by risk, CPA margin, then maneuver size.
- Routing: A* with a zero heuristic. `SHORTEST` minimizes distance; `SAFEST` minimizes risk with a tiny distance tie-break; `BEST` uses explicit normalized time/risk/cost weights of 0.35/0.40/0.25 by default.
- Decision support: orchestration only; no additional model or invented confidence.

## Passenger Safety

No training contract can be validated from the repository because no Passenger Safety notebook is present. The saved `frontend/public/training_results/training_metrics.json` mentions two life-jacket classes and five training epochs, but there is no exact model binary, dataset manifest, preprocessing contract, or artifact hash. It remains display evidence only.

Runtime loaders require task metadata, exact classes/features, artifact SHA-256, metrics bound to the same hash, and the actual `.pt` or tabular artifact. Until supplied, endpoints return `503 MODEL_UNAVAILABLE`.

## Export and parity

`python -m scripts.export_latest_colab_logistics_models --task all` implements the audited offline Logistics export. It writes reports to `outputs/logistics/` and production artifacts to `backend/model_artifacts/logistics/latest_colab/`. Runtime and exporter import the same feature-order constants. Exact Colab/runtime prediction parity remains skipped until the source datasets and serialized artifacts exist.
