"""Reproduce and export validated Logistics models from the three approved CSVs.

This script is offline-only. FastAPI never imports or invokes it. It refuses missing datasets,
uses group-disjoint MMSI evaluation, excludes the ETA target and target-derived speed, and binds
every metric/manifest to the exact serialized artifact SHA-256.
"""
from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from catboost import CatBoostRegressor
from sklearn.ensemble import ExtraTreesClassifier, ExtraTreesRegressor, HistGradientBoostingRegressor
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, mean_absolute_error, mean_squared_error, precision_score, r2_score, recall_score
from sklearn.model_selection import GroupShuffleSplit, train_test_split

from backend.app.core.config import PROJECT_ROOT
from backend.app.logistics.services.data_service import LogisticsDataService
from backend.app.logistics.services.feature_engineering import (
    COLLISION_RISK_FEATURE_ORDER,
    CONGESTION_FEATURE_ORDER,
    ETA_FEATURE_ORDER,
    HISTORICAL_DELAY_ENHANCED_FEATURE_ORDER,
    HISTORICAL_DELAY_FEATURE_ORDER,
    ROUTE_OPTIMIZATION_FEATURE_ORDER,
    ROUTE_OPTIMIZATION_ENHANCED_FEATURE_ORDER,
    WEATHER_RISK_FEATURE_ORDER,
)


CONTRACTS = {
    "collision_risk": {
        "algorithm": "ExtraTreesClassifier", "target": "risk",
        "features": COLLISION_RISK_FEATURE_ORDER, "dataset": "ais",
        "model": lambda: ExtraTreesClassifier(
            n_estimators=700, min_samples_leaf=2, max_features=0.85,
            n_jobs=-1, random_state=42, class_weight="balanced",
        ),
        "prepare": "collision_scenarios",
    },
    "eta": {
        "algorithm": "CatBoostRegressor", "target": "planned_transit_hours", "features": ETA_FEATURE_ORDER,
        "model": lambda: CatBoostRegressor(iterations=500, depth=7, learning_rate=0.05, loss_function="RMSE", verbose=False, random_seed=42),
        "tolerance": 2.0,
    },
    "historical_delay": {
        "algorithm": "ExtraTreesRegressor", "target": "historical_avg_delay_hours", "features": HISTORICAL_DELAY_FEATURE_ORDER,
        "model": lambda: ExtraTreesRegressor(n_estimators=500, min_samples_leaf=2, n_jobs=-1, random_state=42),
        "tolerance": 10.0,
    },
    "historical_delay_enhanced": {
        "algorithm": "ExtraTreesRegressor", "target": "historical_avg_delay_hours",
        "features": HISTORICAL_DELAY_ENHANCED_FEATURE_ORDER,
        "model": lambda: ExtraTreesRegressor(
            n_estimators=700, min_samples_leaf=2, max_features=0.85,
            n_jobs=-1, random_state=42,
        ),
        "tolerance": 10.0, "prepare": "enhanced_operational",
    },
    "congestion": {
        "algorithm": "ExtraTreesClassifier", "target": "port_congestion_class", "features": CONGESTION_FEATURE_ORDER,
        "model": lambda: ExtraTreesClassifier(n_estimators=500, min_samples_leaf=2, n_jobs=-1, random_state=42, class_weight="balanced"),
    },
    "route_optimization": {
        "algorithm": "HistGradientBoostingRegressor", "target": "planned_transit_hours",
        "features": ROUTE_OPTIMIZATION_FEATURE_ORDER,
        "model": lambda: HistGradientBoostingRegressor(max_iter=300, learning_rate=0.05, random_state=42),
        "tolerance": 12.0,
    },
    "weather_risk": {
        "algorithm": "ExtraTreesClassifier", "target": "weather_risk_class",
        "features": WEATHER_RISK_FEATURE_ORDER, "dataset": "weather",
        "model": lambda: ExtraTreesClassifier(
            n_estimators=500, min_samples_leaf=2, n_jobs=-1,
            random_state=42, class_weight="balanced",
        ),
    },
    "route_optimization_enhanced": {
        "algorithm": "ExtraTreesRegressor", "target": "planned_transit_hours",
        "features": ROUTE_OPTIMIZATION_ENHANCED_FEATURE_ORDER,
        "model": lambda: ExtraTreesRegressor(
            n_estimators=700, min_samples_leaf=2, max_features=0.85,
            n_jobs=-1, random_state=42,
        ),
        "tolerance": 12.0, "prepare": "enhanced_route",
    },
}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def split_by_mmsi(frame: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
    if "MMSI" not in frame:
        raise ValueError("Dataset 3 must contain MMSI for group-disjoint evaluation")
    if frame["MMSI"].nunique() < 3:
        raise ValueError("At least three distinct MMSI groups are required")
    splitter = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=42)
    return next(splitter.split(frame, groups=frame["MMSI"]))


def regression_metrics(actual: pd.Series, predicted: np.ndarray, tolerance: float) -> dict:
    return {
        "mae_hours": float(mean_absolute_error(actual, predicted)),
        "rmse_hours": float(mean_squared_error(actual, predicted) ** 0.5),
        "r2": float(r2_score(actual, predicted)),
        f"within_{tolerance:g}_hours_rate": float(np.mean(np.abs(np.asarray(actual) - predicted) <= tolerance)),
        "tolerance_hours": tolerance,
    }


def classification_metrics(actual: pd.Series, predicted: np.ndarray, classes: list[str]) -> dict:
    return {
        "accuracy": float(accuracy_score(actual, predicted)),
        "macro_precision": float(precision_score(actual, predicted, average="macro", zero_division=0)),
        "macro_recall": float(recall_score(actual, predicted, average="macro", zero_division=0)),
        "macro_f1": float(f1_score(actual, predicted, average="macro", zero_division=0)),
        "classes": classes,
        "confusion_matrix": confusion_matrix(actual, predicted, labels=classes).tolist(),
        "class_distribution": actual.value_counts().sort_index().to_dict(),
    }


def weather_risk_target(frame: pd.DataFrame) -> pd.Series:
    """Create the documented operational risk label from Dataset 2 observations."""
    risk = pd.Series("Low", index=frame.index, dtype="object")
    medium = (frame["Wave_Height_m"] >= 2.5) | (frame["W"] >= 20) | (frame["Visibility_km"] < 5)
    high = (frame["Wave_Height_m"] >= 4) | (frame["W"] >= 30) | (frame["Visibility_km"] < 2)
    risk.loc[medium] = "Medium"
    risk.loc[high] = "High"
    return risk


def collision_scenario_frame(service: LogisticsDataService, rows_per_class: int = 4000) -> pd.DataFrame:
    """Build a balanced CPA/TCPA rule-surrogate benchmark from observed AIS distributions."""
    rng = np.random.default_rng(42)
    ais = service.ais[["SOG", "COG", "Draft"]].apply(pd.to_numeric, errors="coerce").dropna()
    ais = ais.loc[(ais["SOG"] >= 0) & (ais["SOG"] <= 80)].reset_index(drop=True)
    if len(ais) < 2:
        raise ValueError("At least two valid AIS observations are required for collision scenarios")
    definitions = {
        "CRITICAL": ((0.02, 0.49), (1.0, 29.0)),
        "HIGH": ((0.50, 0.99), (1.0, 59.0)),
        "MEDIUM": ((1.00, 1.99), (1.0, 119.0)),
        "LOW": ((2.00, 6.00), (1.0, 180.0)),
    }
    records: list[pd.DataFrame] = []
    for label, (cpa_range, tcpa_range) in definitions.items():
        own = ais.iloc[rng.integers(0, len(ais), rows_per_class)].reset_index(drop=True)
        target = ais.iloc[rng.integers(0, len(ais), rows_per_class)].reset_index(drop=True)
        own_course = own["COG"].to_numpy(float) % 360.0
        target_course = target["COG"].to_numpy(float) % 360.0
        own_speed = own["SOG"].to_numpy(float)
        target_speed = target["SOG"].to_numpy(float)
        course_difference = np.abs((own_course - target_course + 180.0) % 360.0 - 180.0)
        relative_speed = np.sqrt(
            own_speed**2 + target_speed**2
            - 2.0 * own_speed * target_speed * np.cos(np.deg2rad(course_difference))
        )
        cpa = rng.uniform(*cpa_range, rows_per_class)
        tcpa = rng.uniform(*tcpa_range, rows_per_class)
        separation = np.sqrt(cpa**2 + (relative_speed * tcpa / 60.0) ** 2)
        separation = np.maximum(separation, cpa + 1e-6)
        records.append(pd.DataFrame({
            "MMSI": [f"scenario-{label}-{index}" for index in range(rows_per_class)],
            "own_sog": own_speed, "target_sog": target_speed,
            "own_cog": own_course, "target_cog": target_course,
            "course_difference": course_difference, "separation_nm": separation,
            "own_draft": own["Draft"].to_numpy(float),
            "target_draft": target["Draft"].to_numpy(float),
            "relative_speed_knots": relative_speed,
            "relative_bearing_degrees": rng.uniform(-180.0, 180.0, rows_per_class),
            "relative_course_degrees": course_difference,
            "closing_ratio": relative_speed / np.maximum(separation, 1e-6),
            "cpa_nm": cpa, "tcpa_minutes": tcpa,
            "cpa_separation_ratio": cpa / np.maximum(separation, 1e-6),
            "risk": label,
        }))
    return pd.concat(records, ignore_index=True)


def enhanced_operational_frame(service: LogisticsDataService) -> pd.DataFrame:
    frame = service.logistics.drop_duplicates().copy()
    ais = service.ais.groupby("MMSI").agg(
        ais_mean_sog=("SOG", "mean"), ais_std_sog=("SOG", "std"),
        ais_mean_draft=("Draft", "mean"), ais_mean_cargo=("CargoWeight_MT", "mean"),
    ).reset_index()
    weather = service.weather.groupby("MMSI").agg(
        wx_mean_wind=("W", "mean"), wx_max_wave=("Wave_Height_m", "max"),
        wx_min_visibility=("Visibility_km", "min"), wx_mean_pressure=("SLP", "mean"),
    ).reset_index()
    frame = frame.merge(ais, on="MMSI", how="left").merge(weather, on="MMSI", how="left")
    eps = 1e-6
    frame["route_distance_ratio"] = frame["planned_distance_km"] / frame["alternative_distance_km"].clip(lower=eps)
    frame["hazard_load"] = frame["restricted_zone_count"] + frame["navigational_hazard_count"] + frame["route_conflict_zone_count"]
    frame["hazard_density"] = frame["hazard_load"] / frame["planned_distance_km"].clip(lower=eps)
    frame["channel_clearance_ratio"] = frame["channel_depth_m"] / frame["channel_width_m"].clip(lower=eps)
    frame["congestion_pressure"] = (frame["berth_occupancy_pct"] / 100.0) * (1 + frame["vessels_waiting"]) + frame["queue_wait_hours"]
    frame["queue_pressure"] = frame["vessels_waiting"] * frame["queue_wait_hours"]
    frame["berth_pressure"] = (frame["berth_occupancy_pct"] / 100.0) * (1 + frame["vessels_waiting"])
    frame["processing_hours"] = frame[["loading_hours", "unloading_hours", "port_service_hours", "customs_clearance_hours"]].sum(axis=1)
    frame["cargo_pressure"] = frame["cargo_handling_required_mt"] / frame["cargo_handling_capacity_mt_day"].clip(lower=eps)
    frame["risk_burden"] = frame[["route_operational_risk_score", "navigation_complexity_score", "seasonal_route_risk", "geopolitical_risk_score"]].sum(axis=1)
    frame["congestion_queue"] = frame["port_congestion_score"] * (1 + frame["queue_wait_hours"])
    frame["weather_exposure"] = frame["wx_max_wave"] * (1 + frame["wx_mean_wind"] / 20.0) / frame["wx_min_visibility"].clip(lower=0.1)
    return frame


def train_task(task: str, data_root: Path, artifact_root: Path, output_root: Path) -> dict:
    contract = CONTRACTS[task]
    service = LogisticsDataService(data_root)
    source_dataset = contract.get("dataset", "logistics")
    frame = (
        collision_scenario_frame(service) if contract.get("prepare") == "collision_scenarios"
        else enhanced_operational_frame(service) if contract.get("prepare") in {"enhanced_route", "enhanced_operational"}
        else (service.weather if source_dataset == "weather" else service.logistics).drop_duplicates().copy()
    )
    if task == "weather_risk":
        frame[contract["target"]] = weather_risk_target(frame)
    required = [*contract["features"], contract["target"], "MMSI"]
    missing = [column for column in required if column not in frame]
    if missing:
        raise ValueError(f"Dataset 3 lacks required {task} columns: {missing}")
    clean = frame[required].dropna().copy()
    if contract.get("prepare") == "collision_scenarios":
        train_index, test_index = train_test_split(
            np.arange(len(clean)), test_size=0.20, random_state=42,
            stratify=clean[contract["target"]],
        )
    else:
        train_index, test_index = split_by_mmsi(clean)
    training, test = clean.iloc[train_index], clean.iloc[test_index]
    features = contract["features"]
    model = contract["model"]()
    model.fit(training[features], training[contract["target"]])
    predictions = np.asarray(model.predict(test[features])).reshape(-1)
    if task in {"collision_risk", "congestion", "weather_risk"}:
        predictions = predictions.astype(str)
        classes = sorted(clean[contract["target"]].astype(str).unique().tolist())
        metrics = classification_metrics(test[contract["target"]].astype(str), predictions, classes)
    else:
        predictions = predictions.astype(float)
        metrics = regression_metrics(test[contract["target"]], predictions, contract["tolerance"])

    version = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    artifact_dir = artifact_root / task
    output_dir = output_root / task
    artifact_dir.mkdir(parents=True, exist_ok=True)
    output_dir.mkdir(parents=True, exist_ok=True)
    model_path = artifact_dir / ("model.cbm" if task == "eta" else "model.joblib")
    if task == "eta":
        model.save_model(str(model_path))
    else:
        joblib.dump(model, model_path)
    artifact_hash = sha256(model_path)
    dataset_hashes = {kind: sha256(service.dataset_path(kind)) for kind in ("ais", "weather", "logistics")}
    metadata = {
        "task": task, "algorithm": contract["algorithm"], "target": contract["target"],
        "version": version, "artifact_sha256": artifact_hash, "dataset_sha256": dataset_hashes,
        "split": (
            "Stratified random holdout, test_size=0.20, random_state=42"
            if contract.get("prepare") == "collision_scenarios"
            else "GroupShuffleSplit by MMSI, test_size=0.20, random_state=42"
        ),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "training_workflow": "notebooks/maritime_logistics_ml_ETA_FEATURE_ENGINEERING_SAVED_OUTPUT.ipynb",
        "execution_environment": "local_reproduction_of_colab_workflow",
        "source_dataset": source_dataset,
    }
    if task == "weather_risk":
        metadata["target_definition"] = {
            "High": "wave >= 4m or wind >= 30 or visibility < 2km",
            "Medium": "wave >= 2.5m or wind >= 20 or visibility < 5km",
            "Low": "all other observations",
        }
    if task == "collision_risk":
        metrics["evaluation_type"] = "CPA/TCPA rule-surrogate agreement; not observed collision accuracy"
        metadata["evaluation_type"] = "CPA/TCPA rule-surrogate agreement; not observed collision accuracy"
        metadata["target_definition"] = {
            "CRITICAL": "CPA < 0.5 nm and 0 <= TCPA < 30 minutes",
            "HIGH": "CPA < 1.0 nm and 0 <= TCPA < 60 minutes",
            "MEDIUM": "CPA < 2.0 nm and 0 <= TCPA < 120 minutes",
            "LOW": "all other generated scenarios",
        }
    bound_metrics = {**metrics, "artifact_sha256": artifact_hash, "model_version": version, "test_rows": len(test)}
    (artifact_dir / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    (artifact_dir / "feature_order.json").write_text(json.dumps({"features": features}, indent=2), encoding="utf-8")
    (artifact_dir / "metrics.json").write_text(json.dumps(bound_metrics, indent=2), encoding="utf-8")
    (output_dir / "metrics.json").write_text(json.dumps(bound_metrics, indent=2), encoding="utf-8")
    pd.DataFrame({"MMSI": test["MMSI"], "actual": test[contract["target"]], "prediction": predictions}).to_csv(output_dir / "predictions.csv", index=False)
    return {"task": task, "version": version, "metrics": metrics, "artifact": str(model_path.relative_to(PROJECT_ROOT))}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--task", choices=["all", *CONTRACTS], default="all")
    parser.add_argument("--data-root", type=Path, default=PROJECT_ROOT / "backend" / "data")
    parser.add_argument("--artifact-root", type=Path, default=PROJECT_ROOT / "backend" / "model_artifacts" / "logistics" / "latest_colab")
    parser.add_argument("--output-root", type=Path, default=PROJECT_ROOT / "outputs" / "logistics")
    arguments = parser.parse_args()
    tasks = CONTRACTS if arguments.task == "all" else [arguments.task]
    results = [train_task(task, arguments.data_root, arguments.artifact_root, arguments.output_root) for task in tasks]
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
