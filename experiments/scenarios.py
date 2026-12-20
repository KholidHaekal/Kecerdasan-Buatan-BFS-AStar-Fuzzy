"""Validasi pasangan titik untuk eksperimen pada peta acuan."""

from algorithms.contracts import Point


def check_point(point: list[int], rows: list[str]) -> Point:
    if not isinstance(point, list) or len(point) != 2:
        raise ValueError("Koordinat harus berbentuk [x, y].")
    x, y = point
    if any(type(n) is not int or not 0 <= n < 25 for n in point):
        raise ValueError(f"Koordinat di luar peta: {point}")
    if rows[y][x] in "#F":
        raise ValueError(f"Koordinat terhalang tembok atau api: {point}")
    return x, y


def validate_trials(data: dict, rows: list[str]) -> None:
    repeats = data.get("repetitions")
    if type(repeats) is not int or repeats < 10:
        raise ValueError("Setiap pasangan memerlukan minimal 10 pengulangan.")
    pairs = data.get("pairs")
    if not isinstance(pairs, list):
        raise ValueError("Daftar pasangan titik wajib diisi.")
    unique = set()
    for pair in pairs:
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError("Setiap kasus memerlukan titik awal dan tujuan.")
        unique.add(tuple(check_point(point, rows) for point in pair))
    if len(unique) < 5:
        raise ValueError("Sediakan minimal lima pasangan titik yang berbeda.")
