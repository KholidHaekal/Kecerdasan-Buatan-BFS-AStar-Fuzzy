"""Eksperimen pada salinan peta acuan tanpa cache rute dan tanpa animasi."""

from algorithms import SEARCH
from simulation.engine import initial_cells
from simulation.fire import smoke_map, weights


def benchmark(config):
    cells = initial_cells(config)
    terrain = weights(cells, smoke_map(cells), config["settings"]["costs"])
    trials = config["experiments"]
    results = []
    for i, (start, goal) in enumerate(trials["pairs"]):
        for method, search in SEARCH.items():
            runs = [search(terrain, tuple(start), tuple(goal))
                    for _ in range(trials["repetitions"])]
            route = runs[0]
            results.append({
                "case": i + 1, "method": method, "start": start, "goal": goal,
                "path": route.path, "steps": route.steps, "cost": route.cost,
                "examined": route.examined,
                "durations_ns": [r.duration_ns for r in runs],
                "mean_ms": sum(r.duration_ns for r in runs) / len(runs) / 1e6,
            })
    return results
