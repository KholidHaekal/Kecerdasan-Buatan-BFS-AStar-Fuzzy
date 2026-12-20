"""Pemilihan aksi. Bedakan biaya medan dari konsumsi baterai per langkah."""

from dataclasses import dataclass

from algorithms import SEARCH
from algorithms.contracts import Point, Route
from algorithms.grid import neighbors
from .fire import smoke_map, weights


@dataclass(frozen=True)
class Plan:
    action: str
    name: str
    route: Route
    target: int | Point | None = None


def choose_action(m):
    """Pilih target terjangkau, periksa biaya energi, lalu cari alternatif."""
    pos, home = m.pos, m.home
    capacity = m.settings["battery_capacity"]
    spray = m.settings["water_per_action"]

    def stations_from(start):
        routes = [m.route(start, s) for s in m.stations]
        return sorted((r for r in routes if r.path), key=lambda r: r.steps)

    def feasible(plan, reserve):
        # Jangan meminta isi ulang berulang kali untuk target yang mustahil.
        route = plan.route
        if not route.path:
            return None
        need_water = plan.action == "fire" and m.water < spray
        if route.steps + reserve <= m.battery and not need_water:
            return plan
        if m.battery == capacity and not need_water:
            return None
        for trip in stations_from(pos):
            if trip.steps > m.battery:
                continue
            station = trip.path[-1]
            onward = m.route(station, route.path[-1])
            if onward.path and onward.steps + reserve <= capacity:
                return Plan("refill", "Stasiun isi ulang", trip)
        return None

    if m.cargo is not None:
        drop = feasible(Plan("drop", "Zona evakuasi", m.route(pos, home)), 0)
        if drop:
            return drop
    else:
        stations = stations_from(home)
        for v in m.ranked:
            if v.state or not stations:
                continue
            back = m.route(v.point, home)
            if not back.path:
                continue
            pick = Plan("pick", f"Korban {v.id}", m.route(pos, v.point), v.id)
            result = feasible(pick, back.steps + stations[0].steps)
            if result:
                return result

    # Kumpulkan komponen tujuan yang terputus agar api pembuka akses didahulukan.
    goals = {home, *m.stations}
    if m.cargo is None:
        goals.update(v.point for v in m.victims if not v.state)
    isolated = {p for p in goals if not m.route(pos, p).path}
    stack = list(isolated)
    while stack:
        for p in neighbors(stack.pop()):
            if p in m.weights and p not in isolated:
                isolated.add(p)
                stack.append(p)

    candidates = []
    for fire in m.fires:
        adjacent = neighbors(fire)
        opens = any(p in isolated for p in adjacent)
        for side in adjacent:
            if side in m.weights:
                route = m.route(pos, side)
                if route.path:
                    candidates.append((not opens, route.cost, side[::-1], fire[::-1]))
    for _, _, cell, source in sorted(candidates):
        side, fire = cell[::-1], source[::-1]
        reserve = stations_from(side)
        # Api dapat menjadi satu-satunya penghalang akses stasiun.
        # Uji jalur setelah pemadaman pada salinan, tanpa mengubah misi.
        if not reserve and any(p in isolated for p in neighbors(fire)):
            after = {**m.cells, fire: "~"}
            terrain = weights(after, smoke_map(after), m.settings["costs"])
            routes = [SEARCH[m.method](terrain, side, s) for s in m.stations]
            reserve = sorted((r for r in routes if r.path), key=lambda r: r.steps)
        if not reserve:
            continue
        plan = Plan("fire", f"Api {fire}", m.route(pos, side), fire)
        result = feasible(plan, reserve[0].steps)
        if result:
            return result
    return None
