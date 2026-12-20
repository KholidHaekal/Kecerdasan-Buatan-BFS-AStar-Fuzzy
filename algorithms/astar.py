"""A* empat arah dengan heuristik Manhattan dan biaya masuk positif."""

from heapq import heappop, heappush
from itertools import count
from math import inf
from time import perf_counter_ns

from .contracts import Point, Route
from .grid import Weights, finish, manhattan, neighbors


def astar(weights: Weights, start: Point, goal: Point) -> Route:
    started = perf_counter_ns()
    minimum = min(weights.values(), default=1)
    if minimum <= 0:
        raise ValueError("Biaya A* harus positif.")

    # Setiap langkah mengurangi jarak paling banyak satu dan berbiaya >= minimum.
    def h(p):
        return manhattan(p, goal) * minimum

    order = count()
    heap = []
    if start in weights and goal in weights:
        heappush(heap, (h(start), next(order), 0, start))
    best = {start: 0}
    parent = {start: None}
    seen = []
    while heap:
        _, _, g, u = heappop(heap)
        if g != best[u]:
            continue  # Entri lama tidak dihitung sebagai pemeriksaan simpul.
        seen.append(u)
        if u == goal:
            break
        for v in neighbors(u):
            if v not in weights:
                continue
            candidate = g + weights[v]
            if candidate < best.get(v, inf):
                best[v] = candidate
                parent[v] = u
                heappush(heap, (candidate + h(v), next(order), candidate, v))
    return finish("A*", weights, parent, seen, goal, started)
