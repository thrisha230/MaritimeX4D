# Training outputs

This directory contains evaluation reports produced by offline training or supplied training evidence. It is separate from `backend/model_artifacts`, which contains only artifacts accepted by the production loaders.

- `logistics/` contains both the supplied Colab's decoded saved outputs and freshly generated, MMSI-group-disjoint predictions/metrics for ETA, historical delay, and congestion. Each fresh metrics file is bound to the exact deployed artifact SHA-256.
- `logistics/` also contains real operational validation outputs for Delay Action, berth allocation, collision assessment, collision avoidance, shortest/safest/best routes, and Decision Support. These reports include hashes of the approved source datasets.
- `passenger_safety/` has a status output for person detection, fire/smoke, life jacket, and safety risk. No deployable Passenger Safety model binary was supplied, so unavailable features are reported explicitly instead of receiving fake inference results.

`manifest.json` is the root feature index. Regenerate the operational/status outputs with `python -m scripts.generate_all_feature_outputs`.

FastAPI never trains models during startup or requests.
