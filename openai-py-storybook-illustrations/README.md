# openai-py-storybook-illustrations

![Python](https://img.shields.io/badge/python-3.12%2B-3776AB?style=flat&logo=python&logoColor=white)
![OpenAI SDK](https://img.shields.io/badge/openai-python-412991?style=flat&logo=openai&logoColor=white)
![Opik](https://img.shields.io/badge/opik-2.4-2f54eb?style=flat)

*Paint a picture book page by page, and keep every page's art-direction brief and the picture it produced together in Opik.*

When an image model draws page 7 of a picture book and the hedgehog suddenly has the wrong scarf, "which wording did we send?" is hard to answer: the output is a picture, you cannot grep it, and the art director's brief lives in somebody's notes. This example shows a small way out. The art-direction brief lives in the Opik prompt library with two versions, each page is one trace, and the generated PNG is attached to that trace.

## What you'll build

A Python CLI that illustrates *Juniper and the Lantern Moth*, a two-page fictional book in `data/book.json` (a character sheet plus one scene per page). It does this:

1. Registers the brief as the prompt `storybook-art-direction` in the Opik library: **v1** only states the scene; **v2** adds the character sheet, a gouache palette, a no-lettering rule and room for a caption.
2. Reads both versions back from the library and renders each one for each page.
3. Calls `gpt-image-2` (`quality="low"`, `1024x1024`, the cheapest setting) through the OpenAI Python SDK: 2 versions x 2 pages = 4 images.
4. Opens one `illustrate-page` trace per image, with the PNG attached.

## See it in Opik

Open the project **openai-py-storybook-illustrations**. After one run it holds 4 traces, tagged `storybook` and `v1` or `v2`, with `brief_version` and `page` in the metadata.

Open any trace. The root span `illustrate-page` (type general) has one child, `images.generate` (type llm), whose input is the exact rendered prompt that went to OpenAI. In the trace's attachments you will find the generated PNG (`v1-page1.png`, ... `v2-page2.png`), which Opik previews inline. In our run each llm span recorded 249-252 tokens for the v1 pages and 338-341 for the v2 pages (the longer brief is billed as more input tokens), with a small estimated cost of $0.0003 and $0.0007 respectively. That cost covers the token usage the API reports; check your OpenAI invoice for the true price of the image.

Then open **Prompts** and `storybook-art-direction`: two versions (v1: 92 characters, v2: 381), and the diff view highlights what the art director added. The traces are linked to their exact version, so you can go from a picture to the brief that made it.

## Run it yourself

1. Install [uv](https://docs.astral.sh/uv/) and start an Opik server (a local install listens on `http://localhost:5173/api/`).
2. `cp .env.example .env` and set `OPENAI_API_KEY` (a repo-root `.env` also works). `OPIK_URL_OVERRIDE`, `OPIK_WORKSPACE` and `OPIK_API_KEY` are only needed for non-default or authenticated deployments such as Opik Cloud.
3. `uv run storybook` (about a minute; four low-quality images cost a few cents). PNGs are written to `output/` (git-ignored).
4. `uv run python verify.py` prints the traces, spans, tokens, cost, attachments and prompt versions it finds in Opik.
5. `uv run pytest` runs the offline tests; they need no keys. Set `OPIK_TRACK_DISABLE=true` to make sure no traces are sent.

## Poke around

- Add a third page to `data/book.json` and re-run: the prompt versions stay at exactly two, because the library only creates a version when the text changes.
- Edit `BRIEF_V2` in `src/storybook/briefs.py` (say, a different palette) and re-run: it becomes v3, and the new traces link to it.
- Compare `v1-page2.png` and `v2-page2.png` in the trace attachments: does the hedgehog look like the same character across pages? Image models treat rules as suggestions, so judge it by eye.
- Change `QUALITY` in `src/storybook/images.py` to `medium` and compare the token usage on the span.

## Gotchas we hit

- **`The model 'gpt-image-1' does not exist` (400).** Image model names are retired and vary by account; list what your key can use with `[m.id for m in OpenAI().models.list() if "image" in m.id]`. This example uses `MODEL = "gpt-image-2"` in `src/storybook/images.py`.
- **No span appears for `client.images.generate`.** `track_openai` wraps chat completions and the Responses API, not the Images API. Wrap the call yourself: `@opik.track(type="llm", capture_output=False)`, then call `opik_context.update_current_span(provider="openai", model=..., usage=...)`. Without provider, model and usage the span shows no cost.
- **Usage keys.** The Images API reports `input_tokens` / `output_tokens`; pass them to Opik as `prompt_tokens` / `completion_tokens` / `total_tokens`.
- **Huge or empty trace output.** The response holds the image as base64 megabytes. Turn off `capture_output` and log a summary, then attach the saved file with `opik_context.update_current_trace(attachments=[Attachment(data=path, file_name=..., content_type="image/png")])`.
- **Extra prompt versions on re-run.** `create_prompt` compares against the latest version, so re-registering v1 after v2 exists would add a v3. `library.py` creates v1 only when the prompt does not exist yet, then registers v2 (a no-op if unchanged).

## How it's put together

- `data/book.json` — the fictional book: title, character sheet, page scenes.
- `src/storybook/book.py` — loads the book.
- `src/storybook/briefs.py` — the v1 and v2 brief templates and the `{{variable}}` renderer.
- `src/storybook/library.py` — registers and reads back the prompt versions in Opik.
- `src/storybook/images.py` — the `gpt-image-2` call, traced as an llm span.
- `src/storybook/cli.py` — the page loop and the `illustrate-page` trace with its attachment.
- `verify.py` — queries Opik for traces, spans, cost, attachments and prompt versions.
- `tests/test_storybook.py` — offline tests with a stubbed image client, including a traced call with tracking disabled.

*built with Opik · inspired by Opik's examples and documentation*
