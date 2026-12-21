"""Eksperimen pada salinan peta acuan tanpa cache rute dan tanpa animasi."""

from algorithms import SEARCH
from simulation.engine import initial_cells
from simulation.fire import smoke_map, weights


def run_pairs(config):
    cells = initial_cells(config)
    terrain = weights(cells, smoke_map(cells), config["settings"]["costs"])
    trials = config["experiments"]
    for i, (start, goal) in enumerate(trials["pairs"]):
        for method, search in SEARCH.items():
            runs = [search(terrain, tuple(start), tuple(goal))
                    for _ in range(trials["repetitions"])]
            yield i + 1, method, start, goal, runs


def benchmark(config):
    results = []
    for case, method, start, goal, runs in run_pairs(config):
        route = runs[0]
        results.append({
            "case": case, "method": method, "start": start, "goal": goal,
            "path": route.path, "steps": route.steps, "cost": route.cost,
            "examined": route.examined,
            "durations_ns": [r.duration_ns for r in runs],
            "mean_ms": sum(r.duration_ns for r in runs) / len(runs) / 1e6,
        })
    return results
