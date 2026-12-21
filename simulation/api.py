"""Antarmuka JSON untuk satu proses Flask lokal. Setiap tab memiliki misi sendiri."""

from collections import OrderedDict
from secrets import token_urlsafe
from threading import Lock

from flask import Blueprint, jsonify, request

from algorithms.fuzzy import explain
from experiments.benchmark import benchmark
from .engine import Mission
from .environment import SIZE


def index(point):
    x, y = point
    return y * SIZE + x


def snapshot(m):
    """Ubah koordinat menjadi indeks hanya pada batas antarmuka Canvas."""
    plan = None
    if m.plan:
        r = m.plan.route
        plan = dict(name=m.plan.name, action=m.plan.action,
                    reason=m.plan.reason, method=r.method,
                    spray=index(m.plan.target) if m.plan.action in ("fire", "shield") else None,
                    victim=m.plan.target if m.plan.action == "pick" else None,
                    r=dict(path=list(map(index, r.path)), seen=list(map(index, r.visited)),
                           n=r.steps, c=r.cost, ms=r.duration_ns / 1e6))
    return dict(
        method=m.method, time=m.time, pos=index(m.pos), ended=m.ended,
        battery=m.battery, water=m.water, plan=plan, log=list(m.log),
        cargo=[v.id for v in m.cargo], grid=list(m.cells.values()),
        totals=dict(moves=m.moves, cost=m.travel_cost, refills=m.refills,
                    extinguished=m.extinguished, barriers=m.barriers,
                    trips=m.trips, shared=m.shared_trips),
        remaining=m.settings["time_limit"] - m.time,
        forecast=[m.eta(p) if p in m.arrival else None for p in m.cells],
        revision=m.revision, danger=[m.danger.get(p) for p in m.cells],
        fire=sorted(map(index, m.fires)),
        smoke=[m.smoke.get(p, 0) for p in m.cells],
        costs=[m.weights.get(p) for p in m.cells],
        ranked=[v.id for v in m.ranked],
        victims=[dict(id=v.id, k=index(v.point), state=v.state, h=v.health,
                      d=v.danger, manual=v.manual, p=v.score, active=v.active,
                      eta=m.eta(v.point) if v.point in m.arrival else None)
                 for v in m.victims],
    )


def integer(data, key):
    value = data.get(key)
    if type(value) is not int:
        raise ValueError(f"{key} harus berupa bilangan bulat.")
    return value


def body():
    data = request.get_json()
    if not isinstance(data, dict):
        raise ValueError("Gunakan objek JSON.")
    return data


def api(config):
    routes = Blueprint("api", __name__, url_prefix="/api")
    sessions = OrderedDict()
    lock = Lock()

    @routes.errorhandler(ValueError)
    def invalid(error):
        return jsonify(error=str(error)), 400

    @routes.post("/fuzzy")
    def fuzzy():
        data = body()
        return jsonify(explain(data.get("health"), data.get("danger")))

    @routes.post("/experiments")
    def experiments():
        body()
        return jsonify(benchmark(config))

    @routes.post("/missions")
    def start():
        data = body()
        method = data.get("method", "A*")
        dynamic = data.get("dynamic", False)
        if method not in ("A*", "BFS") or type(dynamic) is not bool:
            raise ValueError("Metode atau skenario tidak valid.")
        mission = Mission(config, method, dynamic)
        key = token_urlsafe(18)
        with lock:
            sessions[key] = mission
            if len(sessions) > 16:
                sessions.popitem(last=False)
        return jsonify(id=key, state=snapshot(mission)), 201

    @routes.post("/missions/<key>")
    def command(key):
        data = body()
        action = data.get("action")
        with lock:
            if key not in sessions:
                return jsonify(error="Misi kedaluwarsa. Tekan Ulang."), 404
            sessions.move_to_end(key)
            m = sessions[key]
            if m.ended:
                return jsonify(error="Misi selesai. Tekan Ulang."), 409
            if action == "step":
                m.step()
            elif action == "method":
                m.change_method(data.get("method"))
            elif action == "edit":
                cell = integer(data, "cell")
                m.edit((cell % SIZE, cell // SIZE), data.get("symbol"))
            elif action == "restore":
                m.set_inputs(integer(data, "victim"))
            elif action == "inputs":
                m.set_inputs(integer(data, "victim"), integer(data, "health"),
                             integer(data, "danger"))
            else:
                raise ValueError("Aksi tidak dikenal.")
            return jsonify(state=snapshot(m))

    return routes
