"""Offline corpus of ranger field notes and a tiny keyword search over it."""

import math
import pathlib
import re

DATA_DIR = pathlib.Path(__file__).parent / "data"

# Question filler that would otherwise look rare in a small corpus.
STOPWORDS = frozenset(
    "the a an and or of to in for is are was were be been what how why when "
    "which who with on by as at it its if into from that this these those do "
    "does did not no so any some during over this year season reserve heronmere".split()
)


def load_notes(data_dir: pathlib.Path = DATA_DIR) -> list[dict]:
    """One searchable entry per '##' dated note in each season file."""
    entries = []
    for path in sorted(data_dir.glob("*.md")):
        title, *notes = path.read_text().split("\n## ")
        for note in notes:
            entries.append({"source": path.name, "text": f"{title.strip()}\n\n## {note.strip()}"})
    return entries


def tokens(text: str) -> set[str]:
    """Lowercase words minus stopwords, with a crude plural strip (visitors -> visitor)."""
    words = re.findall(r"[a-z0-9]+", text.lower())
    return {w[:-1] if len(w) > 3 and w.endswith("s") else w for w in words} - STOPWORDS


def search(query: str, entries: list[dict], k: int = 3) -> list[dict]:
    """Rank notes by the rarity-weighted query words they contain."""
    docs = [tokens(e["text"]) for e in entries]

    def rarity(term: str) -> float:
        containing = sum(1 for d in docs if term in d)
        return math.log(len(docs) / containing) if containing else 0.0

    terms = tokens(query)
    scored = sorted(
        zip(entries, docs), key=lambda p: sum(rarity(t) for t in terms if t in p[1]), reverse=True
    )
    return [e for e, _ in scored[:k]]
