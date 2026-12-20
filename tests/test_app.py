"""Pemeriksaan aplikasi tanpa membuka port jaringan."""

import json
import re
import shutil
import tempfile
import unittest
from pathlib import Path

from algorithms.contracts import Route
from app import create_app

ROOT = Path(__file__).resolve().parents[1]


class ApplicationTests(unittest.TestCase):
    def setUp(self):
        self.client = create_app().test_client()

    def test_page_matches_config(self):
        page = self.client.get("/")
        self.assertEqual(page.status_code, 200)
        raw = page.text.split('id="scenario">', 1)[1].split("</script>", 1)[0]
        self.assertEqual(json.loads(raw), self.client.get("/api/config").json)

    def test_local_assets(self):
        html = self.client.get("/").text
        urls = re.findall(r'(?:src|href)="([^"]+)"', html)
        self.assertTrue(any(url.endswith(".css") for url in urls))
        self.assertTrue(any(url.endswith(".js") for url in urls))
        for url in urls:
            with self.subTest(url=url), self.client.get(url) as response:
                self.assertTrue(url.startswith("/static/"))
                self.assertEqual(response.status_code, 200)

    def test_reference_map_matches_stage_two(self):
        spec = next((ROOT / "docs").glob("02-*.md")).read_text(encoding="utf-8")
        rows = spec.split("```text\n", 1)[1].split("```", 1)[0].splitlines()
        self.assertEqual(rows, self.client.get("/api/config").json["layout"]["rows"])

    def test_read_only(self):
        self.assertEqual(self.client.post("/api/config").status_code, 405)
        self.assertEqual(self.client.get("/.git/config").status_code, 404)

    def test_route_contract(self):
        self.assertIsNone(Route("BFS", (), None, 3, 10).steps)
        self.assertEqual(Route("A*", ((12, 12),), 0, 1, 10).steps, 0)


class ValidationTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / "config"
        shutil.copytree(ROOT / "config", self.folder)

    def change(self, name, edit):
        path = self.folder / name
        data = json.loads(path.read_text(encoding="utf-8"))
        edit(data)
        path.write_text(json.dumps(data), encoding="utf-8")

    def test_settings_are_loaded(self):
        self.change("settings.json", lambda d: d.update(time_limit=300))
        client = create_app(self.folder).test_client()
        self.assertEqual(client.get("/api/config").json["settings"]["time_limit"], 300)

    def test_bad_cost(self):
        self.change("settings.json", lambda d: d["costs"].update(wet=0))
        with self.assertRaisesRegex(ValueError, "biaya"):
            create_app(self.folder)

    def test_duplicate_start(self):
        def duplicate(data):
            data["rows"][1] = data["rows"][1].replace(".", "E", 1)

        self.change("maps/gedung-a.json", duplicate)
        with self.assertRaisesRegex(ValueError, "satu E"):
            create_app(self.folder)

    def test_isolated_victim(self):
        def block(data):
            for x, y in [(4, 3), (4, 5), (3, 4), (5, 4)]:
                row = data["rows"][y]
                data["rows"][y] = row[:x] + "#" + row[x + 1:]

        self.change("maps/gedung-a.json", block)
        with self.assertRaisesRegex(ValueError, "terisolasi"):
            create_app(self.folder)

    def test_bad_experiment(self):
        self.change("experiments.json", lambda d: d.update(repetitions=9))
        with self.assertRaisesRegex(ValueError, "10 pengulangan"):
            create_app(self.folder)

    def test_repeated_pair(self):
        self.change("experiments.json", lambda d: d.update(pairs=d["pairs"][:1] * 5))
        with self.assertRaisesRegex(ValueError, "lima pasangan"):
            create_app(self.folder)
