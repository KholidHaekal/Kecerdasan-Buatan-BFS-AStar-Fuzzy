"""Keadaan satu misi FireMind. Satu pemanggilan step menjalankan satu detik."""

from collections import deque
from dataclasses import dataclass
from math import inf

from algorithms import SEARCH
from algorithms.contracts import Point
from algorithms.fuzzy import priority
from . import fire
from .environment import SIZE, validate_map
from .robot import choose_action


@dataclass
class Victim:
    id: int
    point: Point
    health: int
    state: str = ""
    manual: int | None = None
    original: int | None = None
    danger: int = 0
    score: float = 0
    active: tuple = ()


def initial_cells(config, dynamic=False):
    layout = config["layout"]
    cells = {(x, y): c for y, row in enumerate(layout["rows"])
             for x, c in enumerate(row)}
    if dynamic:
        cells[tuple(layout["dynamic_opening"])] = "."
    return cells


class Mission:
    def __init__(self, config, method="A*", dynamic=False):
        self.settings = config["settings"]
        self.cells = initial_cells(config, dynamic)
        self.home = self.pos = next(p for p, c in self.cells.items() if c == "E")
        self.stations = [p for p, c in self.cells.items() if c == "S"]
        ids = {int(c): p for p, c in self.cells.items() if c.isdigit()}
        self.victims = [Victim(i, ids[i], h)
                        for i, h in enumerate(self.settings["health"], 1)]
        self.method = method
        self.time = 0
        self.revision = 0
        self.moves = self.travel_cost = self.refills = self.extinguished = 0
        self.cargo = []
        self.barriers = self.shared_trips = self.trips = 0
        self.ended = ""
        self.plan = None
        self.log = deque(maxlen=40)
        self.refill()
        self.record("Peta dinamis dimuat." if dynamic else "Peta acuan dimuat.", "blue")
        self.rebuild()
        self.decide()

    def record(self, message, color="mint"):
        mins, secs = divmod(self.time, 60)
        self.log.appendleft((f"{mins:02}:{secs:02}", message, color))

    def refill(self):
        self.battery = self.settings["battery_capacity"]
        self.water = self.settings["water_capacity"]

    def rebuild(self):
        self.revision += 1
        self.fires = fire.sources(self.cells)
        self.arrival = fire.forecast(self.cells)
        self.protection = {}
        self.smoke = fire.smoke_map(self.cells)
        self.danger = {p: fire.danger(p, self.fires, self.smoke)
                       for p, tile in self.cells.items() if tile != "#"}
        self.weights = fire.weights(self.cells, self.smoke, self.settings["costs"])
        self.routes = {}

    def route(self, start, goal):
        # Cache per misi. Bersihkan saat peta atau metode berubah.
        key = (start, goal)
        if key not in self.routes:
            if len(self.routes) >= 256:
                self.routes.clear()
            self.routes[key] = SEARCH[self.method](self.weights, start, goal)
        return self.routes[key]

    def eta(self, p):
        waves = self.arrival.get(p)
        if waves is None:
            return inf
        interval = self.settings["fire_interval"]
        return max(0, waves * interval - self.time % interval)

    def decide(self, before_action=False):
        # Pada detik gelombang, aksi detik ini belum dijalankan.
        self.offset = 0 if before_action else 1
        for v in self.victims:
            if v.state:
                continue
            v.danger = (v.manual if v.manual is not None else
                        max(self.danger[v.point], max(0, 100 - 5 * self.eta(v.point))))
            result = priority(v.id, v.health, v.danger)
            v.score, v.active = result.score, result.active_rules

        def order(v):
            cost = self.route(self.pos, v.point).cost if not v.state else None
            return bool(v.state), -v.score, cost if cost is not None else inf, v.id

        self.ranked = sorted(self.victims, key=order)
        previous = self.plan.name if self.plan else None
        self.plan = choose_action(self)
        if self.plan and self.plan.name != previous:
            text = "Target · " + self.plan.name
            if self.plan.action == "pick":
                text += f" · skor {self.victims[self.plan.target - 1].score:.2f}"
            self.record(text, "gold")
        elif not self.plan and not self.ended:
            self.record("Tidak ada aksi yang layak.", "hot")

    def edit(self, point, symbol):
        if (point not in self.cells or any(n in (0, SIZE - 1) for n in point)
                or self.cells[point] in "ES" or point == self.pos
                or any(v.point == point and not v.state for v in self.victims)):
            raise ValueError("Sel ini dilindungi.")
        if symbol not in ("#", "F", "~", "."):
            raise ValueError("Jenis medan tidak dikenal.")
        if self.time == 0:
            # Validasi salinan agar suntingan yang ditolak tidak mengubah misi.
            trial = self.cells.copy()
            trial[point] = symbol
            validate_map(["".join(trial[x, y] for x in range(SIZE)) for y in range(SIZE)])
        self.cells[point] = symbol
        self.rebuild()
        self.record(f"Peta diubah di {point}.", "blue")
        self.decide()

    def change_method(self, method):
        if method not in ("BFS", "A*"):
            raise ValueError("Pilih BFS atau A*.")
        self.method = method
        self.routes.clear()
        self.record("Metode rute · " + method, "blue")
        self.decide()

    def set_inputs(self, victim_id, health=None, danger=None):
        if not 1 <= victim_id <= len(self.victims):
            raise ValueError("ID korban tidak valid.")
        v = self.victims[victim_id - 1]
        if v.state:
            raise ValueError("Korban sudah ditangani.")
        if health is None and danger is None:
            if v.original is not None:
                v.health = v.original
            v.manual = v.original = None
            if not v.health:
                v.state = "Gugur"
        else:
            if (type(health) is not int or not 1 <= health <= 100
                    or type(danger) is not int or not 0 <= danger <= 100):
                raise ValueError("Gunakan H 1–100 dan D 0–100.")
            if v.original is None:
                v.original = v.health
            v.health, v.manual = health, danger
        self.record(f"Masukan korban {victim_id} diperbarui.", "gold")
        self.decide()

    def wave(self):
        added = fire.spread(self.cells)
        if added:
            self.rebuild()
            self.record(f"Api menyebar ke {len(added)} sel.", "hot")
        for v in self.victims:
            if v.state:
                continue
            damage = (0, 2, 5)[self.smoke.get(v.point, 0)]
            v.health = max(0, v.health - damage)
            if v.original is not None:
                v.original = max(0, v.original - damage)
            if v.point in self.fires or v.health == 0:
                v.state = "Gugur"
                self.record(f"Korban {v.id} gugur.", "hot")

    def act(self):
        task = self.plan
        if task.route.steps:
            self.pos = task.route.path[1]
            self.moves += 1
            self.travel_cost += self.weights[self.pos]
            self.battery -= 1
        elif task.action == "pick":
            v = self.victims[task.target - 1]
            self.cargo.append(v)
            if len(self.cargo) == 2:
                self.shared_trips += 1
            v.state = "Diangkut"
            self.record(f"Korban {v.id} dijemput.")
        elif task.action == "drop":
            v = self.cargo.pop(0)
            v.state = "Selamat"
            self.record(f"Korban {v.id} selamat.")
            if not self.cargo:
                self.trips += 1
        elif task.action == "refill":
            self.refills += 1
            self.refill()
            self.record("Air dan baterai terisi penuh.", "blue")
        elif task.action in ("fire", "shield"):
            if task.action == "fire":
                self.extinguished += 1
                message = f"Api di {task.target} dipadamkan."
            else:
                self.barriers += 1
                message = f"Lantai {task.target} dibasahi untuk menahan api."
            self.cells[task.target] = "~"
            self.water -= self.settings["water_per_action"]
            self.rebuild()
            self.record(message, "blue")

    def finish(self, reason):
        saved = sum(v.state == "Selamat" for v in self.victims)
        full = saved == len(self.victims) and not self.fires
        status = "Berhasil" if full else "Berhasil sebagian" if saved else "Gagal"
        self.ended = f"{status} · {reason}"
        self.plan = None
        for v in self.cargo:
            v.state = "Belum dievakuasi"
        self.cargo.clear()
        self.record(self.ended, "hot")

    def step(self):
        if self.ended:
            return
        self.time += 1
        if self.time % self.settings["fire_interval"] == 0:
            self.wave()
            if self.pos in self.fires:
                return self.finish("Robot terkena api")
            self.decide(before_action=True)
        if not self.plan:
            if not any(self.route(self.pos, s).path for s in self.stations):
                return self.finish("Akses stasiun terputus")
            return self.finish("Tidak ada aksi yang layak")
        self.act()
        if not self.fires and all(v.state in ("Selamat", "Gugur") for v in self.victims):
            return self.finish("Semua target ditangani")
        if self.time >= self.settings["time_limit"]:
            return self.finish("Batas waktu tercapai")
        self.decide()
