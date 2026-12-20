"""Uji interaksi ketiga metode dengan mesin misi dan Flask."""

import unittest
from pathlib import Path

from app import create_app
from simulation.engine import Mission
from simulation.environment import load_config
from simulation.fire import smoke_map, spread

CONFIG = load_config(Path(__file__).resolve().parents[1] / "config")


class SimulationTests(unittest.TestCase):
    def test_fire_and_smoke(self):
        m = Mission(CONFIG, dynamic=True)
        self.assertEqual(spread(m.cells), {(2, 3)})
        self.assertEqual(smoke_map(m.cells)[2, 4], 2)
        self.assertEqual(smoke_map(m.cells)[2, 5], 1)
        self.assertEqual(spread(m.cells), {(1, 3), (3, 3), (2, 4)})
        self.assertEqual(m.cells[22, 3], "~")
        cells = {(x, 0): c for x, c in enumerate("FES~F#..")}
        self.assertFalse(spread(cells))
        self.assertNotIn((6, 0), smoke_map(cells))

    def test_fuzzy_changes_actual_route(self):
        m = Mission(CONFIG)
        for v in m.victims:
            m.set_inputs(v.id, 90, 10)
        m.set_inputs(4, 90, 90)
        self.assertEqual(m.plan.target, 4)
        path = m.plan.route.path
        m.set_inputs(4, 90, 10)
        m.set_inputs(5, 90, 90)
        self.assertEqual(m.plan.target, 5)
        self.assertNotEqual(m.plan.route.path, path)
        m.set_inputs(5)
        self.assertIsNone(m.victims[4].manual)

    def test_replan_before_moving(self):
        m = Mission(CONFIG)
        blocked = m.plan.route.path[1]
        m.edit(blocked, "#")
        self.assertNotIn(blocked, m.plan.route.path)
        m.step()
        self.assertNotEqual(m.pos, blocked)

    def test_initial_edit_atomic(self):
        m = Mission(CONFIG)
        for point in [(3, 4), (5, 4), (4, 3)]:
            m.edit(point, "#")
        before = m.revision
        with self.assertRaisesRegex(ValueError, "terisolasi"):
            m.edit((4, 5), "#")
        self.assertEqual(m.revision, before)
        self.assertEqual(m.cells[4, 5], ".")
        self.assertTrue(m.route(m.home, (4, 4)).path)

    def test_one_extinguish_restores_station_route(self):
        m = Mission(CONFIG)
        m.pos = (2, 12)
        for point in [(1, 12), (2, 11), (2, 13)]:
            m.cells[point] = "#"
        m.cells[3, 12] = "F"
        m.rebuild()
        m.decide()
        self.assertEqual(m.plan.action, "fire")
        m.step()
        self.assertEqual((m.moves, m.travel_cost, m.extinguished), (0, 0, 1))
        self.assertEqual(m.water, 90)
        self.assertEqual(m.cells[3, 12], "~")
        self.assertEqual(m.route(m.pos, (4, 12)).steps, 2)

    def test_recharge_and_reset(self):
        m = Mission(CONFIG)
        m.pos = m.stations[0]
        m.battery = m.water = 0
        m.decide()
        self.assertEqual(m.plan.action, "refill")
        m.step()
        self.assertEqual((m.battery, m.water), (100, 100))
        m.edit((2, 3), ".")
        self.assertEqual(Mission(CONFIG).cells[2, 3], "~")

    def test_complete_missions(self):
        for method in ("BFS", "A*"):
            for dynamic in (False, True):
                m = Mission(CONFIG, method, dynamic)
                for _ in range(CONFIG["settings"]["time_limit"]):
                    if m.ended:
                        break
                    m.step()
                    self.assertGreaterEqual(min(m.battery, m.water), 0)
                    if not m.ended:
                        self.assertNotIn(m.pos, m.fires)
                self.assertTrue(m.ended)
                if not dynamic:
                    self.assertTrue(all(v.state == "Selamat" for v in m.victims))
                    self.assertFalse(m.fires)


class ApiTests(unittest.TestCase):
    def setUp(self):
        self.client = create_app().test_client()

    def test_commands_and_isolated_tabs(self):
        one, two = [self.client.post("/api/missions", json={}).json for _ in range(2)]
        first = "/api/missions/" + one["id"]
        second = "/api/missions/" + two["id"]
        self.assertEqual(self.client.post(first, json={"action": "step"}).json["state"]["time"], 1)
        change = {"action": "method", "method": "BFS"}
        result = self.client.post(second, json=change).json["state"]
        self.assertEqual((result["time"], result["method"]), (0, "BFS"))
        for invalid in ({"action": "edit", "cell": 312, "symbol": "#"},
                        {"action": "inputs", "victim": 4, "health": 0, "danger": 90},
                        {"action": "method", "method": "DFS"}):
            self.assertEqual(self.client.post(first, json=invalid).status_code, 400)

    def test_live_metrics(self):
        new = self.client.post("/api/missions", json={}).json
        url = "/api/missions/" + new["id"]
        start = new["state"]
        self.assertEqual(start["totals"]["cost"], 0)
        for v in start["victims"]:
            self.assertEqual(v["d"], start["danger"][v["k"]])
        step = self.client.post(url, json={"action": "step"}).json["state"]
        self.assertEqual(step["totals"]["moves"], 1)
        self.assertEqual(step["totals"]["cost"], start["costs"][step["pos"]])
        edit = self.client.post(url, json={"action": "edit", "cell": 109, "symbol": "#"}).json["state"]
        self.assertGreater(edit["revision"], step["revision"])
        self.assertEqual(edit["totals"], step["totals"])

    def test_lab_and_experiment(self):
        api = self.client
        self.assertEqual(api.post("/api/fuzzy", json={"health": [], "danger": 0}).status_code, 400)
        scores = [api.post("/api/fuzzy", json={"health": 90, "danger": d}).json["score"]
                  for d in (10, 90)]
        self.assertLess(scores[0], scores[1])
        rows = api.post("/api/experiments", json={}).json
        self.assertEqual(sum(len(r["durations_ns"]) for r in rows), 100)
        self.assertEqual([(r["method"], r["steps"], r["cost"])
                          for r in rows if r["case"] == 4],
                         [("BFS", 6, 11), ("A*", 8, 8)])
