"""Illustrate the book page by page with each art-direction brief version."""

import os
from pathlib import Path

import opik
from dotenv import load_dotenv
from openai import OpenAI
from opik import Attachment, Opik, Prompt, opik_context

from storybook.book import load_book
from storybook.briefs import render
from storybook.images import generate_png, save_png
from storybook.library import ensure_brief_versions

PROJECT = "openai-py-storybook-illustrations"
OUTPUT_DIR = Path("output")


# One trace per page illustration. The PNG is attached to the trace (a real Opik
# attachment, viewable in the trace panel) while the llm span below carries the prompt.
@opik.track(name="illustrate-page", type="general", project_name=PROJECT, capture_input=False)
def illustrate_page(
    client: OpenAI, brief: Prompt, version: str, page_number: int, prompt: str
) -> Path:
    png = generate_png(client, prompt)
    path = save_png(png, OUTPUT_DIR, f"{version}-page{page_number}.png")
    opik_context.update_current_trace(
        input={"brief_version": version, "page": page_number, "prompt": prompt},
        output={"file": path.name, "bytes": len(png)},
        metadata={"brief_version": version, "page": page_number},
        tags=["storybook", version],
        # Links the trace to the exact prompt-library version, so the prompt page lists it.
        prompts=[brief],
        attachments=[Attachment(data=str(path), file_name=path.name, content_type="image/png")],
    )
    return path


def main() -> None:
    load_dotenv(override=False)  # example .env first
    load_dotenv(Path(__file__).resolve().parents[3] / ".env", override=False)  # repo root
    os.environ.pop("OPENAI_BASE_URL", None)
    client = OpenAI()
    opik_client = Opik(project_name=PROJECT)
    briefs = ensure_brief_versions(opik_client, PROJECT)
    book = load_book()
    for version, brief in briefs.items():
        for page in book.pages:
            prompt = render(
                brief.prompt,  # template text comes from the library, not the code
                title=book.title,
                page_number=page.number,
                scene=page.scene,
                character_sheet=book.character_sheet,
            )
            path = illustrate_page(client, brief, version, page.number, prompt)
            print(f"{version} page {page.number}: {path}")
    # Traces are sent in the background; flush so none are lost when the script exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
