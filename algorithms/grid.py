"""Peta biaya masuk. Titik yang tidak tercantum tidak dapat dilalui."""

from time import perf_counter_ns

from .contracts import Method, Point, Route

Weights = dict[Point, int]


def neighbors(point: Point) -> tuple[Point, ...]:
    x, y = point
    return (x, y - 1), (x + 1, y), (x, y + 1), (x - 1, y)


def manhattan(a: Point, b: Point) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


def finish(method: Method, weights: Weights, parent: dict, seen: list[Point],
           goal: Point, started: int) -> Route:
    path = []
    cost = None
    if seen and seen[-1] == goal:
        current = goal
        while current is not None:
            path.append(current)
            current = parent[current]
        path.reverse()
        cost = sum(weights[p] for p in path[1:])
    elapsed = perf_counter_ns() - started
    return Route(method, tuple(path), cost, len(seen), elapsed, tuple(seen))
