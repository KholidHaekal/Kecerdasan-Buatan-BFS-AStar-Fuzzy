"""Penyebaran api dan asap memakai BFS banyak sumber."""

from collections import deque

from algorithms.contracts import Point
from algorithms.grid import manhattan, neighbors


def sources(cells):
    return {p for p, symbol in cells.items() if symbol == "F"}


def spread(cells) -> set[Point]:
    """Satu gelombang saja. Sumber yang sudah padam tidak masuk antrean."""
    frontier = deque(sources(cells))
    added = set()
    for _ in range(len(frontier)):
        for p in neighbors(frontier.popleft()):
            if p in cells and cells[p] not in "#~ESF":
                cells[p] = "F"
                added.add(p)
                frontier.append(p)
    return added


def smoke_map(cells):
    visited = sources(cells)
    queue = deque((p, 0) for p in visited)
    smoke = {}
    while queue:
        u, distance = queue.popleft()
        if distance == 2:
            continue
        for v in neighbors(u):
            if v in visited or cells.get(v, "#") == "#":
                continue
            visited.add(v)
            smoke[v] = 2 - distance
            queue.append((v, distance + 1))
    return smoke


def danger(point, fires, smoke):
    distance = min((manhattan(point, p) for p in fires), default=5)
    return min(100, max(0, 100 - 20 * distance) + 15 * smoke.get(point, 0))


def weights(cells, smoke, costs):
    result = {}
    for p, symbol in cells.items():
        if symbol in "#F":
            continue
        value = costs["wet" if symbol == "~" else "floor"]
        if smoke.get(p) == 2:
            value = max(value, costs["near_fire"], costs["heavy_smoke"])
        elif smoke.get(p) == 1:
            value = max(value, costs["light_smoke"])
        result[p] = value
    return result


def forecast(cells):
    """Jarak dalam gelombang hingga sel terbakar, bila tidak ada intervensi."""
    arrival = {p: 0 for p in sources(cells)}
    queue = deque(arrival)
    while queue:
        p = queue.popleft()
        for q in neighbors(p):
            if q in arrival or cells.get(q, "#") in "#~ES":
                continue
            arrival[q] = arrival[p] + 1
            queue.append(q)
    return arrival
