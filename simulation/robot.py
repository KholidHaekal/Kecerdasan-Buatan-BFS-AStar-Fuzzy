"""Keputusan rover berdasarkan prioritas Fuzzy, jalur dan proyeksi BFS api."""

from dataclasses import dataclass
from math import inf

from algorithms import SEARCH, bfs
from algorithms.contracts import Point, Route
from algorithms.grid import neighbors
from .fire import forecast, smoke_map, weights


@dataclass(frozen=True)
class Plan:
    action: str
    name: str
    route: Route
    target: int | Point | None = None
    reason: str = ""


def safe_route(m, start, goal, delay=0):
    """Api menjalar sebelum gerak. Sel harus aman sampai rover meninggalkannya."""
    first = m.offset + delay

    def safe(point, step):
        return m.eta(point) > first + step

    route = m.route(start, goal)
    if not route.path or not safe(start, 0):
        return None
    if all(safe(p, i) for i, p in enumerate(route.path)):
        return route
    # Jalur termurah A* bisa terlambat. BFS menyaring menurut detik kedatangan.
    alternative = bfs(m.weights, start, goal, safe=safe)
    return alternative if alternative.path else None


def stations(m, start, delay=0):
    choices = [safe_route(m, start, s, delay) for s in m.stations]
    return sorted((r for r in choices if r), key=lambda r: (r.steps, r.cost))


def refill(m, reason):
    if (m.battery == m.settings["battery_capacity"]
            and m.water == m.settings["water_capacity"]):
        return None
    for trip in stations(m, m.pos):
        if trip.steps <= m.battery:
            return Plan("refill", "Stasiun isi ulang", trip, reason=reason)
    return None


def deliver(m):
    route = safe_route(m, m.pos, m.home)
    if not route:
        return None
    if route.steps > m.battery:
        return refill(m, "Baterai kurang untuk kembali ke zona evakuasi.")
    if (len(m.cargo) < m.settings["cargo_capacity"] and m.pos != m.home
            and m.time + m.offset + route.steps + len(m.cargo) + 1 <= m.settings["time_limit"]):
        # Tanpa memutar. Tambahan satu detik jemput dan satu detik turun.
        extra = next((v for v in m.ranked if not v.state and v.point == m.pos), None)
        if extra and all(m.eta(p) > m.offset + i + 1 for i, p in enumerate(route.path)):
            reserve = stations(m, m.home, route.steps + 2 + len(m.cargo))
            if reserve and route.steps + reserve[0].steps <= m.battery:
                return Plan("pick", f"Korban {extra.id}", m.route(m.pos, m.pos), extra.id,
                            "Ada kursi kosong. Penjemputan searah dan jalur pulang aman.")
    return Plan("drop", "Zona evakuasi", route, reason="Antar penumpang ke zona evakuasi.")


def rescue(m):
    for v in m.ranked:
        if v.state:
            continue
        trip = safe_route(m, m.pos, v.point)
        if not trip:
            continue
        back = safe_route(m, v.point, m.home, trip.steps + 1)
        if not back:
            continue
        steps = trip.steps + back.steps
        reserve = stations(m, m.home, steps + 2)
        if not reserve:
            continue
        need = steps + reserve[0].steps
        if need <= m.battery:
            reason = f"Fuzzy {v.score:.1f} · prioritas tertinggi yang bisa dijemput.".replace(".", ",", 1)
            return Plan("pick", f"Korban {v.id}", trip, v.id, reason)
        if m.battery < m.settings["battery_capacity"]:
            choices = []
            for to_s in stations(m, m.pos):
                if to_s.steps > m.battery:
                    continue
                onward = safe_route(m, to_s.path[-1], v.point, to_s.steps + 1)
                if onward and onward.steps + need - trip.steps <= m.settings["battery_capacity"]:
                    choices.append((to_s.steps + onward.steps, to_s.cost + onward.cost, to_s))
            if choices:
                trip = min(choices, key=lambda row: row[:2])[-1]
                return Plan("refill", "Stasiun isi ulang", trip,
                            reason=f"Perlu {need} langkah termasuk cadangan ke stasiun.")
    return None


def benefits(m, point):
    """Bandingkan dua BFS, dengan dan tanpa satu sel basah."""
    if point not in m.protection:
        after = forecast({**m.cells, point: "~"})
        m.protection[point] = {v.id for v in m.victims if v.point in m.arrival
                               and after.get(v.point, inf) > m.arrival[v.point]}
    return sum(v.id in m.protection[point] and not v.state for v in m.victims)


def prevent(m):
    # Tinjau sumber yang masih dapat menyebar dan pintu selebar satu sel.
    if sum(not v.state and v.point in m.arrival for v in m.victims) < 2:
        return None
    candidates = []
    for p, stage in m.arrival.items():
        adj = neighbors(p)
        if stage == 0:
            if not any(m.arrival.get(q) == 1 for q in adj):
                continue
        else:
            up, right, down, left = adj
            if m.cells[p] != "." or not (m.cells[up] == m.cells[down] == "#"
                                         or m.cells[left] == m.cells[right] == "#"):
                continue
        count = benefits(m, p)
        if count < 2:
            continue
        for side in adj:
            if side not in m.weights:
                continue
            route = safe_route(m, m.pos, side)
            if not route or p in route.path:
                continue
            # Sesudah gelombang berikutnya, sumber bisa memiliki cabang api baru.
            next_wave = m.settings["fire_interval"] - m.time % m.settings["fire_interval"]
            deadline = m.eta(p) if stage else next_wave
            if deadline <= m.offset + route.steps:
                continue
            reserve = stations(m, side, route.steps + 1)
            if not reserve or route.steps + reserve[0].steps > m.battery:
                continue
            action = "shield" if stage else "fire"
            name = "Basahi" if stage else "Api"
            reason = f"Prediksi BFS · menahan rambatan ke {count} korban."
            plan = Plan(action, f"{name} {p}", route, p, reason)
            candidates.append((bool(stage), -count, m.eta(p), route.steps, route.cost, p, plan))
    if candidates:
        if m.water < m.settings["water_per_action"]:
            return refill(m, "Air tidak cukup untuk menahan rambatan.")
        return min(candidates, key=lambda row: row[:-1])[-1]
    return None


def extinguish(m):
    # Cari sel api yang memisahkan komponen robot dari tujuan.
    goals = {m.home, *m.stations}
    if not m.cargo:
        goals.update(v.point for v in m.victims if not v.state)
    isolated = {p for p in goals if not m.route(m.pos, p).path}
    stack = list(isolated)
    while stack:
        for p in neighbors(stack.pop()):
            if p in m.weights and p not in isolated:
                isolated.add(p)
                stack.append(p)

    candidates = []
    for source in m.fires:
        adjacent = neighbors(source)
        opens = any(p in isolated for p in adjacent)
        for side in adjacent:
            if side not in m.weights:
                continue
            route = safe_route(m, m.pos, side)
            if route:
                candidates.append((not opens, route.cost, side[::-1], source[::-1]))
    for blocked, _, cell, source in sorted(candidates):
        side, target = cell[::-1], source[::-1]
        route = safe_route(m, m.pos, side)
        reserve = stations(m, side, route.steps + 1)
        if not reserve and not blocked:
            after = {**m.cells, target: "~"}
            terrain = weights(after, smoke_map(after), m.settings["costs"])
            routes = [SEARCH[m.method](terrain, side, s) for s in m.stations]
            reserve = sorted((r for r in routes if r.path), key=lambda r: r.steps)
        if not reserve:
            continue
        if m.water < m.settings["water_per_action"]:
            return refill(m, "Air tidak cukup untuk memadamkan api.")
        if route.steps + reserve[0].steps > m.battery:
            if m.battery < m.settings["battery_capacity"]:
                return refill(m, "Isi baterai sebelum mendekati api.")
            continue
        why = "Buka akses yang terhalang api." if not blocked else "Padamkan api yang dapat dijangkau."
        return Plan("fire", f"Api {target}", route, target, why)
    return None


def choose_action(m):
    if m.cargo:
        return deliver(m) or extinguish(m)
    pick = rescue(m)
    if pick and pick.action == "pick" and m.victims[pick.target - 1].health <= 20:
        return pick
    return prevent(m) or pick or extinguish(m)
