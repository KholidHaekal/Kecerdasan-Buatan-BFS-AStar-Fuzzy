"""Format hasil bersama untuk implementasi Python Tahap 5."""

from dataclasses import dataclass
from typing import Literal

Point = tuple[int, int]
Method = Literal["BFS", "A*"]


@dataclass(frozen=True)
class Route:
    method: Method
    path: tuple[Point, ...]
    cost: int | None
    examined: int
    duration_ns: int
    visited: tuple[Point, ...] = ()

    @property
    def steps(self) -> int | None:
        """Jalur kosong berarti tidak terjangkau. Satu titik berarti nol langkah."""
        return len(self.path) - 1 if self.path else None


@dataclass(frozen=True)
class Priority:
    victim_id: int
    score: float
    active_rules: tuple[int, ...]
