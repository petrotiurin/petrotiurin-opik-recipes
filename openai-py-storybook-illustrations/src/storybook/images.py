"""Generate one page illustration with gpt-image-2 at its cheapest settings."""

import base64
from pathlib import Path

import opik
from openai import OpenAI
from opik import opik_context

MODEL = "gpt-image-2"
SIZE = "1024x1024"
QUALITY = "low"


# track_openai does not wrap images.generate, so this span is opened by hand:
# an llm span named after the call, so the trace shows the exact prompt sent.
# capture_* are off because the raw response is base64 megabytes; we log a summary.
@opik.track(name="images.generate", type="llm", capture_input=False, capture_output=False)
def generate_png(client: OpenAI, prompt: str) -> bytes:
    response = client.images.generate(
        model=MODEL, prompt=prompt, size=SIZE, quality=QUALITY, n=1
    )
    png = base64.b64decode(response.data[0].b64_json)
    usage = response.usage
    # provider + model + usage are what let Opik price the span; usage must use
    # prompt/completion token keys, so the Images API's input/output tokens are renamed.
    opik_context.update_current_span(
        input={"prompt": prompt, "size": SIZE, "quality": QUALITY},
        output={"image_bytes": len(png)},
        provider="openai",
        model=MODEL,
        usage={
            "prompt_tokens": usage.input_tokens,
            "completion_tokens": usage.output_tokens,
            "total_tokens": usage.total_tokens,
        },
    )
    return png


def save_png(png: bytes, out_dir: Path, name: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / name
    path.write_bytes(png)
    return path
