"""Uji pembanding independen. NetworkX hanya untuk verifikasi di sini."""

import random
import unittest

import networkx as nx

from algorithms import astar, bfs
from algorithms.fuzzy import explain, infer
from algorithms.grid import manhattan, neighbors


class SearchTests(unittest.TestCase):
    def test_same_point_and_blocked_paths(self):
        grid = {(0, 0): 7, (2, 0): 2}
        for search in (bfs, astar):
            r = search(grid, (0, 0), (0, 0))
            self.assertEqual((r.steps, r.cost, r.examined), (0, 0, 1))
            for goal in [(1, 0), (2, 0)]:
                r = search(grid, (0, 0), goal)
                self.assertEqual((r.path, r.steps, r.cost), ((), None, None))

    def test_tie_order_and_cost_of_entry(self):
        grid = {(x, y): 3 for x in range(3) for y in range(3)}
        for search in (bfs, astar):
            r = search(grid, (1, 1), (2, 0))
            self.assertEqual(r.path, ((1, 1), (1, 0), (2, 0)))
            self.assertEqual(r.cost, 6)

    def test_reference_on_random_weighted_grids(self):
        rng = random.Random(41)
        start, goal = (0, 0), (7, 7)
        for case in range(30):
            costs = {(x, y): rng.choice([1, 2, 3, 8])
                     for x in range(8) for y in range(8) if rng.random() > 0.21}
            costs[start], costs[goal] = 8, 2
            graph = nx.DiGraph()
            graph.add_nodes_from(costs)
            for u in costs:
                for v in neighbors(u):
                    if v in costs:
                        graph.add_edge(u, v, weight=costs[v])
            for search in (bfs, astar):
                with self.subTest(case=case, method=search.__name__):
                    route = search(costs, start, goal)
                    self.assertEqual(route.examined, len(set(route.visited)))
                    if not nx.has_path(graph, start, goal):
                        self.assertIsNone(route.cost)
                        continue
                    expected = nx.shortest_path_length(
                        graph, start, goal, weight="weight" if search is astar else None
                    )
                    self.assertEqual(route.cost if search is astar else route.steps, expected)
                    self.assertEqual(route.path[0], start)
                    self.assertEqual(route.path[-1], goal)
                    self.assertEqual(route.cost, sum(costs[p] for p in route.path[1:]))
                    for a, b in zip(route.path, route.path[1:]):
                        self.assertEqual(manhattan(a, b), 1)


class FuzzyTests(unittest.TestCase):
    def test_nine_rules_and_centroids(self):
        for i, h in enumerate((0, 50, 100)):
            for j, d in enumerate((0, 50, 100)):
                score, _, active = infer(h, d)
                expected = [[81.42857]*3, [50, 81.42857, 81.42857],
                            [18.57143, 50, 81.42857]][i][j]
                self.assertAlmostEqual(score, expected, places=4)
                self.assertEqual(active, (3 * i + j + 1,))

    def test_overlap_and_boundaries(self):
        result = explain(35, 20)
        self.assertEqual(result["active"], (1, 2, 4, 5))
        self.assertEqual(result["levels"], (0, 0.5, 0.5))
        for h, d in [(0, 100), (20, 80), (35, 35), (50, 50), (80, 20), (100, 0)]:
            self.assertTrue(0 <= infer(h, d)[0] <= 100)
        for invalid in (-1, 101, True, None):
            with self.assertRaises(ValueError):
                infer(invalid, 50)
