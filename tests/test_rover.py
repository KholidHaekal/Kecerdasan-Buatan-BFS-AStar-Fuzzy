"""Regresi keputusan adaptif pada peta bawaan dan kondisi batas."""

from pathlib import Path
import unittest

from simulation.api import snapshot
from simulation.engine import Mission
from simulation.environment import load_config
from simulation.fire import forecast, spread
from simulation.robot import safe_route


CONFIG = load_config(Path(__file__).resolve().parents[1] / "config")


class RoverTests(unittest.TestCase):
    def test_forecast_equals_unopposed_waves(self):
        m = Mission(CONFIG, dynamic=True)
        cells = m.cells.copy()
        arrival = forecast(cells)
        self.assertNotIn(m.home, arrival)
        self.assertNotIn((22, 3), arrival)  # lantai basah
        for wave in range(1, max(arrival.values()) + 2):
            self.assertEqual(spread(cells), {p for p, n in arrival.items() if n == wave})

    def test_priority_and_shared_rescue(self):
        m = Mission(CONFIG)
        self.assertGreater(m.victims[2].score, m.victims[5].score)
        self.assertEqual(m.plan.target, 8)
        for _ in range(28):
            m.step()
        state = snapshot(m)
        self.assertEqual(state["cargo"], [8, 5])
        self.assertEqual(state["remaining"], 572)
        self.assertEqual(state["plan"]["action"], "drop")
        self.assertEqual(m.shared_trips, 1)
        for _ in range(8):
            m.step()
        self.assertEqual(m.trips, 1)
        self.assertFalse(m.cargo)
        self.assertEqual([v.id for v in m.victims if v.state == "Selamat"], [5, 8])

    def test_second_pickup_requires_spare_capacity_energy_and_time(self):
        for constraint in ("capacity", "battery", "time", "hazard"):
            with self.subTest(constraint=constraint):
                m = Mission(CONFIG)
                m.settings = dict(m.settings)
                for _ in range(27):
                    m.step()
                self.assertEqual(m.plan.target, 5)
                if constraint == "capacity":
                    m.settings["cargo_capacity"] = 1
                elif constraint == "battery":
                    m.battery = 7
                elif constraint == "time":
                    m.settings["time_limit"] = m.time + 7
                else:
                    # Satu detik tambahan membuat sel awal terbakar sebelum berangkat.
                    m.arrival[m.pos] = 1
                    m.time += 1
                m.decide()
                self.assertEqual(m.plan.action, "drop")

    def test_actual_fire_precedes_rescue_when_several_are_threatened(self):
        m = Mission(CONFIG)
        m.edit((13, 12), "F")
        self.assertEqual(m.plan.action, "fire")
        m.step()
        self.assertEqual(m.cells[13, 12], "~")
        self.assertEqual((m.extinguished, m.water), (1, 90))
        self.assertEqual(m.plan.action, "pick")

    def test_protection_and_critical_priority(self):
        m = Mission(CONFIG, dynamic=True)
        self.assertEqual(m.plan.action, "shield")
        self.assertEqual(m.eta((4, 4)), 12)
        m.set_inputs(5, 10, 95)
        self.assertEqual((m.plan.action, m.plan.target), ("pick", 5))
        m.set_inputs(5)
        for _ in range(12):
            m.step()
        self.assertEqual((m.barriers, m.water), (1, 90))
        self.assertEqual(m.cells[4, 8], "~")
        self.assertNotIn((4, 8), m.arrival)

    def test_replan_around_future_flame(self):
        m = Mission(CONFIG)
        goal = (15, 12)
        self.assertIn((13, 12), m.route(m.home, goal).path)
        m.arrival[13, 12] = 1
        m.time = 1
        alt = safe_route(m, m.home, goal)
        self.assertEqual(alt.method, "BFS")
        self.assertNotIn((13, 12), alt.path)
        self.assertEqual(alt.path[-1], goal)

    def test_passengers_are_not_saved_when_timeout(self):
        m = Mission(CONFIG)
        m.settings = dict(m.settings, time_limit=18)
        for _ in range(18):
            m.step()
        self.assertEqual(m.victims[7].state, "Belum dievakuasi")
        self.assertFalse(m.cargo)
        self.assertEqual(m.trips, 0)

    def test_dynamic_outcome_both_methods(self):
        for method in ("BFS", "A*"):
            m = Mission(CONFIG, method, dynamic=True)
            for _ in range(m.settings["time_limit"]):
                if m.ended:
                    break
                m.step()
                self.assertLessEqual(len(m.cargo), 2)
                self.assertNotIn(m.pos, m.fires)
                self.assertGreaterEqual(min(m.water, m.battery), 0)
            self.assertGreaterEqual(sum(v.state == "Selamat" for v in m.victims), 6)
            self.assertFalse(m.fires)
            self.assertTrue(m.ended)
            self.assertLess(m.time, m.settings["time_limit"])
