"""Pilihan metode pencarian jalur FireMind."""

from .astar import astar
from .bfs import bfs

SEARCH = {"BFS": bfs, "A*": astar}
