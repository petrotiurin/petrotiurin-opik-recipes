"""Illustrate the book page by page with each art-direction brief version."""

import os
from pathlib import Path

from dotenv import load_dotenv
from openai import OpenAI

from storybook.book import load_book
from storybook.briefs import BRIEF_V1, BRIEF_V2, render
from storybook.images import generate_png, save_png

OUTPUT_DIR = Path("output")


def main() -> None:
    load_dotenv(override=False)  # example .env first
    load_dotenv(Path(__file__).resolve().parents[3] / ".env", override=False)  # repo root
    os.environ.pop("OPENAI_BASE_URL", None)
    client = OpenAI()
    book = load_book()
    for version, template in (("v1", BRIEF_V1), ("v2", BRIEF_V2)):
        for page in book.pages:
            prompt = render(
                template,
                title=book.title,
                page_number=page.number,
                scene=page.scene,
                character_sheet=book.character_sheet,
            )
            png = generate_png(client, prompt)
            path = save_png(png, OUTPUT_DIR, f"{version}-page{page.number}.png")
            print(f"{version} page {page.number}: {path} ({len(png) // 1024} KiB)")


if __name__ == "__main__":
    main()
