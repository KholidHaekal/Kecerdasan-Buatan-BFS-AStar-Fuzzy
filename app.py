"""Titik masuk aplikasi web FireMind."""

from pathlib import Path

from flask import Flask, jsonify, render_template

from simulation.api import api
from simulation.environment import load_config


def create_app(config_dir: Path | None = None) -> Flask:
    app = Flask(__name__)
    folder = config_dir or Path(app.root_path) / "config"
    # Baca sekali. Konfigurasi salah harus terlihat sebelum misi dimulai.
    initial = load_config(folder)

    app.register_blueprint(api(initial))

    @app.get("/")
    def dashboard():
        return render_template("index.html", scenario=initial)

    @app.get("/api/config")
    def config():
        return jsonify(initial)

    return app


if __name__ == "__main__":
    create_app().run(host="127.0.0.1", port=5000, debug=False)
