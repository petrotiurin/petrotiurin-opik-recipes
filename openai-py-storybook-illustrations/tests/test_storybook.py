"""Offline tests: no provider keys, no Opik (run with OPIK_TRACK_DISABLE=true)."""

import base64
from types import SimpleNamespace

from storybook import cli
from storybook.book import load_book
from storybook.briefs import BRIEF_V1, BRIEF_V2, render
from storybook.images import generate_png


class FakeImages:
    """Stands in for client.images: returns a 1-pixel PNG and image-style usage."""

    PNG = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
    )

    def __init__(self):
        self.calls = []

    def generate(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            data=[SimpleNamespace(b64_json=base64.b64encode(self.PNG).decode())],
            usage=SimpleNamespace(input_tokens=30, output_tokens=272, total_tokens=302),
        )


def fake_client():
    return SimpleNamespace(images=FakeImages())


def test_book_has_pages_and_character():
    book = load_book()
    assert len(book.pages) == 2
    assert "Juniper" in book.character_sheet


def test_render_fills_known_variables_and_keeps_unknown():
    assert render("{{a}} and {{ b }} and {{c}}", a="x", b=2) == "x and 2 and {{c}}"


def test_v2_adds_rules_v1_lacks():
    book = load_book()
    page = book.pages[0]
    vars_ = dict(
        title=book.title,
        page_number=page.number,
        scene=page.scene,
        character_sheet=book.character_sheet,
    )
    v1, v2 = render(BRIEF_V1, **vars_), render(BRIEF_V2, **vars_)
    assert "{{" not in v1 and "{{" not in v2
    assert page.scene in v1 and page.scene in v2
    assert "no text" in v2 and "no text" not in v1
    assert book.character_sheet in v2 and book.character_sheet not in v1


def test_generate_png_decodes_image_with_tracking_disabled():
    # @track-decorated; with tracking disabled it behaves like a plain function.
    client = fake_client()
    png = generate_png(client, "a fox")
    assert png == FakeImages.PNG
    call = client.images.calls[0]
    assert call["model"] == "gpt-image-2" and call["quality"] == "low"


def test_illustrate_page_writes_png(tmp_path, monkeypatch):
    monkeypatch.setattr(cli, "OUTPUT_DIR", tmp_path)
    path = cli.illustrate_page(fake_client(), None, "v1", 1, "a fox")
    assert path == tmp_path / "v1-page1.png"
    assert path.read_bytes() == FakeImages.PNG
