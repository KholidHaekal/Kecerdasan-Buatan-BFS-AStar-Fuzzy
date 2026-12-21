"""Bukti Tahap 8. Jalankan dari akar proyek dengan python -m experiments.formal."""

import argparse
import csv
from collections import Counter
from copy import deepcopy
from itertools import product
from pathlib import Path
from statistics import mean, median, stdev

from algorithms import SEARCH
from algorithms.fuzzy import explain
from algorithms.grid import manhattan
from simulation.engine import Mission
from simulation.environment import load_config
from .benchmark import run_pairs


def save(folder, name, rows):
    with (folder / f"{name}.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def coordinates(points):
    return " > ".join(f"({x},{y})" for x, y in points)


def routes(config, folder):
    # Selesaikan pengukuran sebelum validasi, ekspor dan penggambaran.
    batches = list(run_pairs(config))
    terrain = Mission(config).weights
    raw, summary = [], []
    for i, method, start, goal, runs in batches:
        first = runs[0]
        case = dict(kasus=f"P{i}", metode=method, awal=tuple(start), tujuan=tuple(goal))
        for n, r in enumerate(runs, 1):
            if not (r.path and r.path[0] == tuple(start) and r.path[-1] == tuple(goal)
                    and all(manhattan(a, b) == 1 for a, b in zip(r.path, r.path[1:]))
                    and sum(terrain[p] for p in r.path[1:]) == r.cost
                    and r.path == first.path and r.visited == first.visited):
                raise ValueError(f"Rute tidak valid atau berubah pada {case}, ulangan {n}")
            metrics = dict(langkah=r.steps, biaya=r.cost, simpul=r.examined)
            raw.append(dict(**case, ulangan=n, **metrics, waktu_ns=r.duration_ns,
                            rute=coordinates(r.path)))
        ms = [r.duration_ns / 1e6 for r in runs]
        summary.append(dict(**case, **metrics, n=len(ms), rerata_ms=round(mean(ms), 7),
                            median_ms=round(median(ms), 7), sd_ms=round(stdev(ms), 7)))
    save(folder, "pencarian", raw)
    save(folder, "ringkasan", summary)


def controls(folder):
    lane = {(x, y): 8 if y == 0 and 1 <= x <= 3 else 1
            for x in range(5) for y in range(2)}
    rows = []
    for label, grid, end in [("Lorong", lane, (4, 0)), ("Identik", lane, (0, 0)),
                             ("Terisolasi", {(0, 0): 1, (2, 0): 1}, (2, 0))]:
        for method, search in SEARCH.items():
            r = search(grid, (0, 0), end)
            rows.append(dict(kasus=label, metode=method, tujuan=end, langkah=r.steps,
                             biaya=r.cost, simpul=r.examined, rute=coordinates(r.path)))
    save(folder, "kontrol", rows)


def fuzzy(config, folder):
    pairs = list(product((0, 50, 100), repeat=2))
    pairs.extend([(20, 80), (35, 35), (80, 20), (55, 20), (45, 0), (25, 20),
                  (90, 10), (90, 90), (35, 20)])
    rows = []
    for h, d in pairs:
        result = explain(h, d)
        rows.append(dict(H=h, D=d, aturan=" ".join(map(str, result["active"])),
                         skor=round(result["score"], 6)))
    save(folder, "fuzzy", rows)

    choices = []
    for method in SEARCH:
        for d4, d5 in [(90, 10), (10, 90)]:
            m = Mission(config, method)
            for v in m.victims:
                m.set_inputs(v.id, 90, {4: d4, 5: d5}.get(v.id, 10))
            plan = m.plan
            if plan.action != "pick" or plan.target != (4 if d4 > d5 else 5):
                raise ValueError("Prioritas tidak mengubah penjemputan sesuai rancangan.")
            p4, p5 = [round(v.score, 6) for v in m.victims[3:5]]
            m.step()
            choices.append(dict(metode=method, D4=d4, D5=d5, P4=p4, P5=p5,
                                target=plan.target, langkah_pertama=m.pos,
                                rute=coordinates(plan.route.path)))
    save(folder, "keputusan", choices)


class ObservedMission(Mission):
    """Amati rute tepat saat rover bergerak, termasuk setelah gelombang api."""

    def act(self):
        if self.plan.route.steps:
            self.methods[self.plan.route.method] += 1
        super().act()


def missions(config, folder):
    rows, events = [], []
    for dynamic, capacity, method in product((False, True), (2, 1), SEARCH):
        trial = deepcopy(config)
        trial["settings"]["cargo_capacity"] = capacity
        m = ObservedMission(trial, method, dynamic)
        m.methods = Counter()
        case = dict(peta="Dinamis" if dynamic else "Acuan", kapasitas=capacity, mode=method)
        while not m.ended and m.time < m.settings["time_limit"]:
            previous = [v.state for v in m.victims]
            m.step()
            for v, old in zip(m.victims, previous):
                if old != v.state:
                    events.append(dict(**case, detik=m.time, korban=v.id, status=v.state))
        if not m.ended or sum(m.methods.values()) != m.moves:
            raise ValueError(f"Misi tidak konsisten pada {case}")
        states = Counter(v.state for v in m.victims)
        rows.append(dict(**case, selamat=states["Selamat"], gugur=states["Gugur"],
                         detik=m.time, langkah=m.moves, biaya=m.travel_cost,
                         perjalanan=m.trips, ganda=m.shared_trips, isi_ulang=m.refills,
                         padam=m.extinguished, cegah=m.barriers, sisa_api=len(m.fires),
                         langkah_BFS=m.methods["BFS"], langkah_AStar=m.methods["A*"],
                         akhir=m.ended))
    save(folder, "misi", rows)
    save(folder, "peristiwa", events)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("build/eksperimen"))
    out = parser.parse_args().out
    data = out / "data"
    data.mkdir(parents=True, exist_ok=True)
    config = load_config(Path(__file__).resolve().parents[1] / "config")
    routes(config, data)
    controls(data)
    fuzzy(config, data)
    missions(config, data)
    from .plots import draw
    draw(out)
    print(f"Hasil tersimpan di {out.resolve()}")


if __name__ == "__main__":
    main()
