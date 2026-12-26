from __future__ import annotations

from functools import cached_property
from pathlib import Path
from typing import Any, cast

import numpy as np
import pandas as pd

from backend.app.core.config import PROJECT_ROOT, get_settings
from backend.app.core.exceptions import DependencyUnavailableError, ResourceNotFoundError


DATASET_PATTERNS = {
    "ais": "dataset1*.csv",
    "weather": "dataset2*.csv",
    "logistics": "dataset3*.csv",
}


class LogisticsDataService:
    def __init__(self, root: Path | None = None) -> None:
        self.root = root or get_settings().data_root

    def _roots(self) -> list[Path]:
        roots = [self.root]
        legacy = PROJECT_ROOT / "datasets"
        if legacy != self.root:
            roots.append(legacy)
        return roots

    def dataset_path(self, kind: str) -> Path:
        pattern = DATASET_PATTERNS[kind]
        matches: list[Path] = []
        for root in self._roots():
            if root.is_dir():
                matches.extend(path for path in root.rglob(pattern) if path.is_file())
        if not matches:
            raise DependencyUnavailableError(
                f"Approved Logistics Dataset { {'ais': 1, 'weather': 2, 'logistics': 3}[kind] } is unavailable",
                details={"state": "BLOCKED_BY_DATA", "dataset": kind},
            )
        return sorted(matches)[0]

    @cached_property
    def ais(self) -> pd.DataFrame:
        return pd.read_csv(self.dataset_path("ais"))

    @cached_property
    def weather(self) -> pd.DataFrame:
        return pd.read_csv(self.dataset_path("weather"))

    @cached_property
    def logistics(self) -> pd.DataFrame:
        return pd.read_csv(self.dataset_path("logistics"))

    @staticmethod
    def _column(frame: pd.DataFrame, *names: str) -> str:
        lookup = {str(column).casefold(): str(column) for column in frame.columns}
        for name in names:
            if name.casefold() in lookup:
                return lookup[name.casefold()]
        raise DependencyUnavailableError(
            f"Required dataset column is unavailable: {'/'.join(names)}",
            details={"state": "BLOCKED_BY_DATA"},
        )

    def vessel_record(self, vessel_id: str) -> dict:
        frame = self.logistics
        column = self._column(frame, "MMSI", "vessel_id")
        mask = frame[column].astype(str).str.strip() == str(vessel_id).strip()
        matches = frame.loc[mask]
        if matches.empty:
            raise ResourceNotFoundError(f"Unknown vessel/MMSI: {vessel_id}")
        row = matches.iloc[-1].to_dict()  # last exact match, never a failed-selector fallback
        self._add_aggregates(row, vessel_id)
        return row

    def port_records(self, port_id: str) -> pd.DataFrame:
        frame = self.logistics
        column = self._column(frame, "destination_port", "port_id", "port_code")
        mask = frame[column].astype(str).str.strip().str.casefold() == port_id.strip().casefold()
        matches = frame.loc[mask]
        if matches.empty:
            raise ResourceNotFoundError(f"Unknown port: {port_id}")
        return matches.copy()

    def port_record(self, port_id: str) -> dict:
        return self.port_records(port_id).iloc[-1].to_dict()

    def port_details(self, port_id: str) -> dict:
        rows = self.port_records(port_id)
        latest = rows.iloc[-1].to_dict()
        berth_column = next((c for c in rows.columns if str(c).casefold() == "berth_id"), None)
        berths: list[dict] = []
        if berth_column:
            for _, row in rows.drop_duplicates(subset=[berth_column], keep="last").iterrows():
                capacity = float(cast(Any, row.get("berth_capacity", 0)))
                occupancy = float(cast(Any, row.get("berth_occupancy_pct", 0)))
                queue_wait = float(cast(Any, row.get("queue_wait_hours", 0)))
                channel_depth = float(cast(Any, row.get("channel_depth_m", 0)))
                berths.append({
                    "id": str(row[berth_column]),
                    "capacity": capacity,
                    "occupancy_pct": occupancy,
                    "queue_wait_hours": queue_wait,
                    "channel_depth_m": channel_depth,
                    "status": "AVAILABLE" if occupancy < 95 else "OCCUPIED",
                })
        return {"port_id": port_id, "berth_status": berths, "record": latest}

    def _add_aggregates(self, row: dict, vessel_id: str) -> None:
        try:
            ais = self.ais
            col = self._column(ais, "MMSI", "vessel_id")
            selected = ais.loc[ais[col].astype(str).str.strip() == str(vessel_id).strip()]
            if not selected.empty:
                for source, target in (("SOG", "ais_mean_sog"), ("Draft", "ais_mean_draft"), ("CargoWeight_MT", "ais_mean_cargo")):
                    if source in selected:
                        values = np.asarray(pd.to_numeric(selected[source], errors="coerce"), dtype=float)
                        row[target] = float(np.nanmean(values))
                if "SOG" in selected:
                    values = np.asarray(pd.to_numeric(selected["SOG"], errors="coerce"), dtype=float)
                    row["ais_std_sog"] = float(np.nanstd(values, ddof=0))
        except DependencyUnavailableError as exc:
            row.setdefault("data_warnings", []).append({"source": "ais", "reason": exc.message})
        try:
            weather = self.weather
            col = self._column(weather, "MMSI", "vessel_id")
            selected = weather.loc[weather[col].astype(str).str.strip() == str(vessel_id).strip()]
            if not selected.empty:
                aliases = {
                    "wx_mean_wind": ("W", "WSPD", "wind_speed"),
                    "wx_max_wave": ("Wave_Height_m", "wave_height_m"),
                    "wx_min_visibility": ("Visibility_km", "visibility_km"),
                    "wx_mean_pressure": ("SLP", "sea_level_pressure"),
                }
                for target, choices in aliases.items():
                    source = next((name for name in choices if name in selected), None)
                    if source:
                        values = np.asarray(pd.to_numeric(selected[source], errors="coerce"), dtype=float)
                        aggregate = np.nanmin(values) if target == "wx_min_visibility" else np.nanmax(values) if target == "wx_max_wave" else np.nanmean(values)
                        row[target] = float(aggregate)
        except DependencyUnavailableError as exc:
            row.setdefault("data_warnings", []).append({"source": "weather", "reason": exc.message})


data_service = LogisticsDataService()
