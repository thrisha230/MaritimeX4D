"""Extract genuine saved Jupyter/Colab cell outputs into a reviewable folder.

This does not execute or retrain the notebook. It only decodes outputs already
embedded in the supplied ``.ipynb`` and writes a SHA-256 manifest.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
from typing import Any


MIME_EXTENSIONS = {
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/svg+xml": ".svg",
    "text/html": ".html",
    "text/markdown": ".md",
    "text/plain": ".txt",
    "application/json": ".json",
}


def _text(value: Any) -> str:
    return "".join(value) if isinstance(value, list) else str(value)


def _write(path: Path, mime_type: str, payload: Any) -> None:
    if mime_type.startswith("image/") and mime_type != "image/svg+xml":
        path.write_bytes(base64.b64decode(_text(payload)))
    elif mime_type == "application/json":
        path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    else:
        path.write_text(_text(payload), encoding="utf-8")


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def extract(notebook_path: Path, output_root: Path, min_cell: int = 0) -> dict:
    notebook = json.loads(notebook_path.read_text(encoding="utf-8"))
    output_root.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {
        "status": "SAVED_NOTEBOOK_OUTPUT",
        "source_notebook": str(notebook_path.as_posix()),
        "source_sha256": _sha256(notebook_path),
        "executed_now": False,
        "minimum_cell_index": min_cell,
        "cells": [],
    }
    for cell_index, cell in enumerate(notebook.get("cells", [])):
        if cell_index < min_cell or not cell.get("outputs"):
            continue
        cell_entry = {
            "cell_index": cell_index,
            "execution_count": cell.get("execution_count"),
            "source_preview": _text(cell.get("source", [])).strip().splitlines()[:2],
            "files": [],
        }
        for output_index, output in enumerate(cell["outputs"]):
            output_type = output.get("output_type")
            if output_type == "stream":
                filename = f"cell_{cell_index:03d}_output_{output_index:02d}_stream.txt"
                path = output_root / filename
                path.write_text(_text(output.get("text", "")), encoding="utf-8")
                cell_entry["files"].append({"path": filename, "sha256": _sha256(path)})
                continue
            if output_type == "error":
                filename = f"cell_{cell_index:03d}_output_{output_index:02d}_error.txt"
                path = output_root / filename
                path.write_text("\n".join(output.get("traceback", [])), encoding="utf-8")
                cell_entry["files"].append({"path": filename, "sha256": _sha256(path)})
                continue
            for data_index, (mime_type, payload) in enumerate(output.get("data", {}).items()):
                extension = MIME_EXTENSIONS.get(mime_type)
                if extension is None:
                    continue
                mime_label = mime_type.replace("/", "_").replace("+", "_")
                filename = f"cell_{cell_index:03d}_output_{output_index:02d}_{data_index:02d}_{mime_label}{extension}"
                path = output_root / filename
                _write(path, mime_type, payload)
                cell_entry["files"].append({"path": filename, "mime_type": mime_type, "sha256": _sha256(path)})
        if cell_entry["files"]:
            manifest["cells"].append(cell_entry)
    manifest_path = output_root / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return {
        "cells": len(manifest["cells"]),
        "files": sum(len(cell["files"]) for cell in manifest["cells"]),
        "manifest": str(manifest_path),
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("notebook", type=Path)
    parser.add_argument("output_root", type=Path)
    parser.add_argument("--min-cell", type=int, default=0)
    arguments = parser.parse_args()
    print(json.dumps(extract(arguments.notebook, arguments.output_root, arguments.min_cell), indent=2))


if __name__ == "__main__":
    main()
