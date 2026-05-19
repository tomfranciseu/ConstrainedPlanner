from __future__ import annotations

from dataclasses import dataclass


@dataclass
class Assignment:
    by_day: dict[int, int]
