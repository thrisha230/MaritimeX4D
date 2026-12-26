# Maritime Logistics feature outputs

Every supported Logistics feature has a top-level directory with standardized JSON and CSV outputs.

| Feature | JSON | CSV |
|---|---|---|
| ETA | `eta/output.json` | `eta/output.csv` |
| Historical Delay | `historical_delay/output.json` | `historical_delay/output.csv` |
| Port Congestion | `congestion/output.json` | `congestion/output.csv` |
| Delay Action | `delay_action/output.json` | `delay_action/output.csv` |
| Berth Allocation | `berth_allocation/output.json` | `berth_allocation/output.csv` |
| Collision Risk | `collision_risk/output.json` | `collision_risk/output.csv` |
| Collision Avoidance | `collision_avoidance/output.json` | `collision_avoidance/output.csv` |
| Shortest Route | `shortest_route/output.json` | `shortest_route/output.csv` |
| Safest Route | `safest_route/output.json` | `safest_route/output.csv` |
| Best Route | `best_route/output.json` | `best_route/output.csv` |
| Decision Support | `decision_support/output.json` | `decision_support/output.csv` |

Predictive `output.csv` files contain held-out MMSI, actual value/class, and prediction rows. Operational CSVs flatten scalar fields and preserve nested evidence as JSON-valued cells. JSON reports include artifact or dataset SHA-256 provenance.

`notebook_saved_run/` is separate historical Colab evidence and is not counted as a feature output.
