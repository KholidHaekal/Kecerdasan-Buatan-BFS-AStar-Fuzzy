"""Grafik publikasi dari CSV yang tersimpan dan kurva asli mesin Fuzzy."""

import csv
from pathlib import Path

from matplotlib.figure import Figure
from matplotlib.patches import Patch
import numpy as np

from algorithms.fuzzy import DANGER_SETS, SETS, X

INK = "#172f49"
BLUE = "#3056b7"
TEAL = "#008174"
ORANGE = "#c35418"


def panel(ax, title):
    ax.set_title(title, loc="left", color=INK, fontsize=15, weight="bold", pad=11)
    ax.set_axisbelow(True)
    ax.grid(axis="y", color="#dce5ee")
    ax.tick_params(length=0, colors=INK, labelsize=11, pad=6)
    ax.spines[:].set_visible(False)


def heading(fig, title, entries):
    fig.text(.045, .945, title, size=18, weight="bold", color=INK, va="center")
    if not entries:
        return
    fig.legend(handles=[Patch(color=color, label=label) for label, color in entries],
               loc="center right", bbox_to_anchor=(.98, .945), ncol=len(entries),
               frameon=False, fontsize=12, labelcolor=INK, handlelength=1)


def bars(ax, title, labels, series, decimals=0):
    panel(ax, title)
    x = np.arange(len(labels))
    for delta, color, values in zip((-.19, .19), (BLUE, TEAL), series):
        rects = ax.bar(x + delta, values, .35, color=color)
        numbers = [f"{n:.{decimals}f}".replace(".", ",") for n in values]
        ax.bar_label(rects, labels=numbers, color=INK, size=10, weight="bold", padding=4)
    ax.set_xticks(x, labels)
    ax.set_ylim(0, max(map(max, series)) * 1.24)
    ax.margins(x=.03)


def search_chart(rows):
    fig = Figure(figsize=(13, 8))
    heading(fig, "Pencarian pada peta acuan", [("BFS", BLUE), ("A*", TEAL)])
    axes = fig.subplots(2, 2)
    fig.subplots_adjust(top=.82, left=.06, bottom=.06, right=.98, hspace=.42, wspace=.15)
    cases = list(dict.fromkeys(r["kasus"] for r in rows))
    values = {(r["kasus"], r["metode"]): r for r in rows}
    for ax, (key, title) in zip(axes.flat, [
        ("langkah", "Langkah"), ("biaya", "Biaya rute"),
        ("simpul", "Simpul diperiksa"), ("rerata_ms", "Rata-rata waktu (µs)")]):
        scale = 1000 if key == "rerata_ms" else 1
        series = [[float(values[p, m][key]) * scale for p in cases] for m in ("BFS", "A*")]
        bars(ax, title, cases, series, int(scale == 1000))
    return fig


def membership_chart():
    fig = Figure(figsize=(11, 8))
    heading(fig, "Fungsi keanggotaan Mamdani", [])
    fig.subplots_adjust(top=.84, bottom=.06, left=.08, right=.965, hspace=.67)
    for ax, title, curves, names in zip(
        fig.subplots(3, 1),
        ["Kesehatan (H)", "Bahaya (D)", "Prioritas (P)"],
        [SETS, DANGER_SETS, SETS],
        [("Kritis", "Sedang", "Sehat"), ("Rendah", "Sedang", "Tinggi"),
         ("Rendah", "Sedang", "Tinggi")],
    ):
        panel(ax, title)
        for curve, name, color, style in zip(curves, names, [BLUE, TEAL, ORANGE], ["-", "--", "-."]):
            ax.plot(X, curve, color=color, label=name, linewidth=3, linestyle=style)
            ax.fill_between(X, curve, color=color, alpha=.07)
        ax.set(xlim=(0, 100), ylim=(0, 1.06), xticks=range(0, 101, 10), ylabel="μ")
        ax.set_yticks([0, .5, 1], ["0", "0,5", "1"])
        ax.legend(loc="lower right", bbox_to_anchor=(1.01, 1), ncol=3, frameon=False,
                  fontsize=11, labelcolor=INK)
    return fig


def mission_chart(rows):
    fig = Figure(figsize=(12, 4.6))
    heading(fig, "Dampak kapasitas angkut", [("1 kursi", BLUE), ("2 kursi", TEAL)])
    fig.subplots_adjust(top=.74, bottom=.13, left=.06, right=.98, wspace=.19)
    groups = list(dict.fromkeys((r["peta"], r["mode"]) for r in rows))
    index = {(r["peta"], r["mode"], r["kapasitas"]): r for r in rows}
    for ax, (key, title) in zip(fig.subplots(1, 2), [
            ("detik", "Durasi misi (detik simulasi)"), ("biaya", "Biaya perjalanan")]):
        series = [[int(index[p, m, c][key]) for p, m in groups] for c in ("1", "2")]
        bars(ax, title, [f"{p}\n{m}" for p, m in groups], series)
        if key == "detik":
            ax.axhline(600, color=ORANGE, linestyle=":", lw=1.4, zorder=0)
    return fig


def draw(out: Path):
    def read(name):
        with (out / "data" / f"{name}.csv").open(encoding="utf-8", newline="") as f:
            return list(csv.DictReader(f))

    folder = out / "grafik"
    folder.mkdir(exist_ok=True)
    for name, figure in [("pencarian", search_chart(read("ringkasan"))),
                         ("keanggotaan", membership_chart()),
                         ("misi", mission_chart(read("misi")))]:
        figure.savefig(folder / f"{name}.png", dpi=145, facecolor="white")
