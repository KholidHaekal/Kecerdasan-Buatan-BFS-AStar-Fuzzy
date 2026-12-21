"""Mamdani untuk prioritas evakuasi. Nomor aturan 1–9 dibaca per baris."""

from functools import lru_cache

import numpy as np
import skfuzzy as fuzz

from .contracts import Priority

# Baris: kritis, sedang, sehat. Kolom: bahaya rendah, sedang, tinggi.
# Keluaran: 0 rendah, 1 sedang, 2 tinggi.
RULES = ((2, 2, 2), (1, 2, 2), (0, 1, 2))
X = np.arange(101, dtype=float)
SETS = (
    fuzz.trapmf(X, [0, 0, 20, 50]),
    fuzz.trimf(X, [20, 50, 80]),
    fuzz.trapmf(X, [50, 80, 100, 100]),
)


DANGER_SETS = (
    fuzz.trapmf(X, [0, 0, 10, 30]),
    fuzz.trapmf(X, [10, 30, 50, 80]),
    SETS[2],
)


def membership(value: float, curves=SETS) -> list[float]:
    if type(value) not in (int, float) or not 0 <= value <= 100:
        raise ValueError("Nilai fuzzy harus dalam rentang 0 sampai 100.")
    return [float(fuzz.interp_membership(X, curve, value)) for curve in curves]


@lru_cache(maxsize=1024, typed=True)
def infer(health: float, danger: float):
    h, d = membership(health), membership(danger, DANGER_SETS)
    levels = [0.0] * 3
    active = []
    for row, degree in enumerate(h):
        for col, risk in enumerate(d):
            strength = min(degree, risk)
            if strength > 0:
                active.append(1 + row * 3 + col)
                output = RULES[row][col]
                levels[output] = max(levels[output], strength)

    # Tambah titik potong agar centroid tetap akurat untuk input pecahan.
    knots = [20, 35, 50, 65, 80, 0, 100]
    for level in levels:
        knots.extend([20 + 30 * level, 50 - 30 * level,
                      50 + 30 * level, 80 - 30 * level])
    axis = np.unique(knots)
    clipped = [np.minimum(level, np.interp(axis, X, curve))
               for curve, level in zip(SETS, levels)]
    union = np.maximum.reduce(clipped)
    score = float(fuzz.defuzz(axis, union, "centroid"))
    return score, tuple(levels), tuple(active)


def priority(victim_id: int, health: float, danger: float) -> Priority:
    score, _, active = infer(health, danger)
    return Priority(victim_id, score, active)


def explain(health, danger):
    h, d = membership(health), membership(danger, DANGER_SETS)
    score, levels, active = infer(health, danger)
    return dict(score=score, levels=levels, active=active,
                health=h, danger=d, rules=RULES,
                aggregate=[float(v) for v in np.maximum.reduce([
                    np.minimum(curve, level) for curve, level in zip(SETS, levels)
                ])])
