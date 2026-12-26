import json
import csv
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[3]


def load(path: str) -> dict:
    return json.loads((PROJECT_ROOT / path).read_text(encoding="utf-8"))


def test_every_logistics_feature_has_a_real_output_entry():
    expected = {
        "eta",
        "historical_delay",
        "congestion",
        "delay_action",
        "berth_allocation",
        "collision_risk",
        "collision_avoidance",
        "shortest_route",
        "safest_route",
        "best_route",
        "decision_support",
    }
    manifest = load("outputs/logistics/manifest.json")
    assert set(manifest["features"]) == expected
    output_directories = {
        path.name
        for path in (PROJECT_ROOT / "outputs/logistics").iterdir()
        if path.is_dir() and (path / "output.json").is_file()
    }
    assert output_directories == expected
    for feature in manifest["features"].values():
        assert feature["status"] == "AVAILABLE"
        assert (PROJECT_ROOT / feature["output"]).is_file()
        assert (PROJECT_ROOT / feature["csv"]).is_file()
        assert Path(feature["output"]).name == "output.json"
        assert Path(feature["csv"]).name == "output.csv"
        with (PROJECT_ROOT / feature["csv"]).open(encoding="utf-8", newline="") as stream:
            rows = list(csv.DictReader(stream))
        assert rows

    for relative_path in (
        "outputs/logistics/delay_action/output.json",
        "outputs/logistics/berth_allocation/output.json",
        "outputs/logistics/collision_risk/output.json",
        "outputs/logistics/collision_avoidance/output.json",
        "outputs/logistics/shortest_route/output.json",
        "outputs/logistics/safest_route/output.json",
        "outputs/logistics/best_route/output.json",
        "outputs/logistics/decision_support/output.json",
    ):
        report = load(relative_path)
        assert report["status"] == "AVAILABLE"
        assert set(report["dataset_provenance"]) == {"ais", "weather", "logistics"}
        assert "record_id" not in json.dumps(report)


def test_every_safety_feature_has_an_explicit_non_fake_status():
    expected = {"person_detection", "fire_smoke", "life_jacket", "safety_risk"}
    manifest = load("outputs/passenger_safety/manifest.json")
    assert set(manifest["features"]) == expected
    for feature in manifest["features"].values():
        path = PROJECT_ROOT / feature["output"]
        assert path.is_file()
        report = json.loads(path.read_text(encoding="utf-8"))
        assert report["inference_output_created"] is False
        assert report["production_status"]["status"] == "unavailable"


def test_root_manifest_counts_all_features():
    manifest = load("outputs/manifest.json")
    assert manifest["feature_counts"] == {"logistics": 11, "passenger_safety": 4}
