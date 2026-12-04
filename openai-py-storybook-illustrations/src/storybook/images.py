"""Generate one page illustration with gpt-image-1 at its cheapest settings."""

import base64
from pathlib import Path

from openai import OpenAI

MODEL = "gpt-image-1"
SIZE = "1024x1024"
QUALITY = "low"


def generate_png(client: OpenAI, prompt: str) -> bytes:
    response = client.images.generate(
        model=MODEL, prompt=prompt, size=SIZE, quality=QUALITY, n=1
    )
    return base64.b64decode(response.data[0].b64_json)


def save_png(png: bytes, out_dir: Path, name: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / name
    path.write_bytes(png)
    return path
