"""Fictional catalogue loading and a small keyword search (no embeddings, fully offline)."""
import json
import re
from pathlib import Path

import opik

CATALOGUE_PATH = Path(__file__).resolve().parent.parent / "data" / "catalogue.json"
STOPWORDS = {"a", "an", "the", "and", "or", "of", "to", "for", "with", "in", "on", "me", "i", "you",
             "something", "book", "books", "novel", "read", "like", "want", "any", "something",
             "is", "it", "that", "this", "about", "some", "recommend", "please", "have", "do"}


def load_catalogue(path: Path = CATALOGUE_PATH) -> list[dict]:
    return json.loads(path.read_text())


def tokens(text: str) -> set[str]:
    return {w for w in re.findall(r"[a-z']+", text.lower()) if w not in STOPWORDS and len(w) > 2}


def score_book(book: dict, query_tokens: set[str]) -> float:
    """Genre/title matches count double; summary and author matches count once."""
    strong = tokens(" ".join(book["genres"]) + " " + book["title"])
    weak = tokens(book["summary"] + " " + book["author"])
    return 2 * len(query_tokens & strong) + len(query_tokens & weak)


# type="tool" makes retrieval its own span with the query and the books it returned.
# Without it, the OpikTracer can drop retriever runs and you lose sight of what the model was given.
@opik.track(name="search_catalogue", type="tool")
def search_catalogue(query: str, catalogue: list[dict], k: int = 3) -> list[dict]:
    q = tokens(query)
    ranked = sorted(catalogue, key=lambda b: score_book(b, q), reverse=True)
    return [b for b in ranked[:k] if score_book(b, q) > 0]


def format_books(books: list[dict]) -> str:
    if not books:
        return "(no matching books in the catalogue)"
    return "\n".join(
        f"- {b['title']} by {b['author']} ({b['year']}, {b['pages']} pages) [{b['status']}]: {b['summary']}"
        for b in books
    )
