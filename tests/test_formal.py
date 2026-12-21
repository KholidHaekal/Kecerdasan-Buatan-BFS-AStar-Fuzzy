"""Validasi instrumen eksperimen dan kondisi batas Tahap 8."""

import csv
from pathlib import Path
from statistics import mean
from tempfile import TemporaryDirectory
import unittest

import networkx as nx

from algorithms.grid import neighbors
from experiments.formal import controls, fuzzy, routes
from simulation.engine import Mission
from simulation.environment import load_config


CONFIG = load_config(Path(__file__).resolve().parents[1] / "config")


class FormalTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.directory = Path(temp.name)

    def rows(self, name):
        with (self.directory / f"{name}.csv").open(encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))

    def test_repetitions_and_reference_optima(self):
        routes(CONFIG, self.directory)
        raw = self.rows("pencarian")
        summary = self.rows("ringkasan")
        self.assertEqual(len(raw), 100)
        self.assertEqual(len(summary), 10)
        terrain = Mission(CONFIG).weights
        graph = nx.DiGraph()
        for a in terrain:
            for b in neighbors(a):
                if b in terrain:
                    graph.add_edge(a, b, weight=terrain[b])
        for row in summary:
            group = [r for r in raw if (r["kasus"], r["metode"]) == (row["kasus"], row["metode"])]
            self.assertEqual([int(r["ulangan"]) for r in group], list(range(1, 11)))
            avg = mean(int(r["waktu_ns"]) for r in group) / 1e6
            self.assertAlmostEqual(avg, float(row["rerata_ms"]), places=7)
            i = int(row["kasus"][1:]) - 1
            start, end = map(tuple, CONFIG["experiments"]["pairs"][i])
            bfs = row["metode"] == "BFS"
            ref = nx.shortest_path_length(graph, start, end, weight=None if bfs else "weight")
            self.assertEqual(int(row["langkah" if bfs else "biaya"]), ref)

    def test_controls_and_decisions(self):
        controls(self.directory)
        lane = self.rows("kontrol")[:2]
        self.assertEqual([(r["langkah"], r["biaya"]) for r in lane], [("4", "25"), ("6", "6")])
        fuzzy(CONFIG, self.directory)
        self.assertEqual({r["aturan"] for r in self.rows("fuzzy")[:9]}, set("123456789"))
        for row in self.rows("keputusan"):
            expected = "(11, 12)" if row["D4"] == "90" else "(13, 12)"
            self.assertEqual(row["langkah_pertama"], expected)

    def test_route_revision(self):
        for tile in ("F", "#"):
            m = Mission(CONFIG)
            p = m.plan.route.path[1]
            before = m.revision
            m.edit(p, tile)
            self.assertGreater(m.revision, before)
            m.step()
            self.assertNotEqual(m.pos, p)
            if tile == "F":
                self.assertEqual((m.cells[p], m.extinguished), ("~", 1))

    def test_low_battery_diverts_to_station(self):
        m = Mission(CONFIG)
        m.battery = 8
        m.decide()
        self.assertEqual(m.plan.action, "refill")
        self.assertLessEqual(m.plan.route.steps, m.battery)
        self.assertIn(m.plan.route.path[-1], m.stations)

    def test_wave_at_robot_stops_mission_before_action(self):
        m = Mission(CONFIG, dynamic=True)
        m.time = 2
        m.pos = (2, 3)
        m.step()
        self.assertIn("Robot terkena api", m.ended)
        self.assertEqual(m.moves, 0)
