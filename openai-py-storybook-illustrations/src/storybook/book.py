"""Load the picture book (title, character sheet, per-page scenes) from JSON."""

import json
from dataclasses import dataclass
from pathlib import Path

BOOK_PATH = Path(__file__).resolve().parents[2] / "data" / "book.json"


@dataclass(frozen=True)
class Page:
    number: int
    scene: str


@dataclass(frozen=True)
class Book:
    title: str
    character_sheet: str
    pages: list[Page]


def load_book(path: Path = BOOK_PATH) -> Book:
    raw = json.loads(path.read_text())
    return Book(
        title=raw["title"],
        character_sheet=raw["character_sheet"],
        pages=[Page(**p) for p in raw["pages"]],
    )
