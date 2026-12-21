"""Muat peta, skenario api dan parameter dari JSON sebelum Flask berjalan."""

import json
from pathlib import Path

from experiments.scenarios import check_point, validate_trials

SIZE = 25
COST_KEYS = ("floor", "wet", "light_smoke", "heavy_smoke", "near_fire")


def read_object(path: Path) -> dict:
    try:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as exc:
        raise ValueError(f"Gagal membaca {path.name}: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError(f"{path.name} harus berisi objek JSON.")
    return data


def validate_map(rows: list[str]) -> None:
    if not isinstance(rows, list) or len(rows) != SIZE or any(
        not isinstance(row, str) or len(row) != SIZE for row in rows
    ):
        raise ValueError("Ukuran peta harus 25 × 25.")
    cells = "".join(rows)
    if set(cells) - set("#.~ESF12345678"):
        raise ValueError("Ada simbol yang tidak dikenal di peta.")
    if any(cells.count(symbol) != 1 for symbol in "E12345678"):
        raise ValueError("Harus ada satu E dan korban 1–8 masing-masing sekali.")
    if cells.count("S") != 2 or "F" not in cells:
        raise ValueError("Peta memerlukan dua stasiun dan minimal satu api.")
    if any(row[0] + row[-1] != "##" for row in rows) or any(
        c != "#" for c in rows[0] + rows[-1]
    ):
        raise ValueError("Tepi peta harus berupa tembok.")

    # Periksa konektivitas awal saja, tanpa menentukan rute atau biaya.
    pending = [cells.index("E")]
    reached = set(pending)
    while pending:
        k = pending.pop()
        for neighbor in (k - SIZE, k + 1, k + SIZE, k - 1):
            if neighbor not in reached and cells[neighbor] not in "#F":
                reached.add(neighbor)
                pending.append(neighbor)
    for k, symbol in enumerate(cells):
        if symbol in "S12345678" and k not in reached:
            raise ValueError(f"Objek {symbol} terisolasi dari zona evakuasi.")


def load_config(folder: Path) -> dict:
    settings = read_object(folder / "settings.json")
    layout = read_object(folder / "maps" / "gedung-a.json")
    trials = read_object(folder / "experiments.json")
    rows = layout.get("rows")
    validate_map(rows)
    x, y = check_point(layout.get("dynamic_opening"), rows)
    if rows[y][x] != "~":
        raise ValueError("Bukaan dinamis harus berada pada lantai basah.")
    if type(settings.get("cargo_capacity")) is not int or settings["cargo_capacity"] not in (1, 2):
        raise ValueError("Kapasitas angkut harus 1 atau 2.")
    health = settings.get("health")
    if not isinstance(health, list) or len(health) != 8 or any(
        type(h) is not int or not 1 <= h <= 100 for h in health
    ):
        raise ValueError("Isi delapan nilai kesehatan awal dari 1 sampai 100.")
    costs = settings.get("costs")
    if not isinstance(costs, dict) or any(
        type(costs.get(k)) is not int or costs[k] <= 0 for k in COST_KEYS
    ):
        raise ValueError("Setiap biaya medan harus berupa bilangan bulat positif.")
    if len({costs[k] for k in COST_KEYS}) < 3:
        raise ValueError("Gunakan minimal tiga tingkat biaya.")
    for key in ("fire_interval", "time_limit", "water_per_action", "battery_capacity", "water_capacity"):
        value = settings.get(key)
        if type(value) is not int or value <= 0:
            raise ValueError(f"{key} harus berupa bilangan bulat positif.")
    if settings["water_per_action"] > settings["water_capacity"]:
        raise ValueError("Kebutuhan air melebihi kapasitas tangki.")
    validate_trials(trials, rows)
    return {"layout": layout, "settings": settings, "experiments": trials}
