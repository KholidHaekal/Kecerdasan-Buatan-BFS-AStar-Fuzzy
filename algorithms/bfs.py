"""Breadth First Search dengan antrean FIFO."""

from collections import deque
from time import perf_counter_ns

from .contracts import Point, Route
from .grid import Weights, finish, neighbors


def bfs(weights: Weights, start: Point, goal: Point) -> Route:
    """Minimalkan langkah. Biaya aktual dihitung sesudah rute ditemukan."""
    started = perf_counter_ns()
    queue = deque()
    if start in weights and goal in weights:
        queue.append(start)
    parent = {start: None}
    seen = []
    while queue:
        u = queue.popleft()
        seen.append(u)
        if u == goal:
            break
        for v in neighbors(u):
            if v in weights and v not in parent:
                parent[v] = u  # Tandai saat masuk antrean, termasuk pada graf bersiklus.
                queue.append(v)
    return finish("BFS", weights, parent, seen, goal, started)
