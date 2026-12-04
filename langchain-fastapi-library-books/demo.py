"""Start the FastAPI app on a local port, play scripted multi-turn chats, flush Opik, shut down."""
import os
import threading
import time

import httpx
import opik
import uvicorn
from dotenv import load_dotenv

load_dotenv(override=False)
os.environ.setdefault("OPIK_PROJECT_NAME", "langchain-fastapi-library-books")

from library_chat.api import create_app  # noqa: E402  (after env is set)

PORT = 5410
CONVERSATIONS = {
    "patron-cozy-mystery": [
        "Hi! I'm looking for a cozy mystery set somewhere near the sea.",
        "Is that one on the shelf right now?",
        "Anything short from a different author?",
    ],
    "patron-weekend-reads": [
        "Can you suggest something funny to read with my family?",
        "I'd prefer something short, I only have an evening.",
        "Do you have anything about gardening or birds for my dad?",
    ],
}


def main() -> None:
    server = uvicorn.Server(uvicorn.Config(create_app(), port=PORT, log_level="warning"))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{PORT}"
    for _ in range(50):
        try:
            if httpx.get(f"{base}/health").status_code == 200:
                break
        except httpx.TransportError:
            time.sleep(0.2)

    for session_id, turns in CONVERSATIONS.items():
        print(f"\n=== {session_id} ===")
        for message in turns:
            r = httpx.post(f"{base}/chat", json={"message": message, "session_id": session_id}, timeout=60)
            r.raise_for_status()
            print(f"patron: {message}\nbot:    {r.json()['reply']}\n")

    server.should_exit = True
    thread.join(timeout=10)
    # Traces are sent in a background batch; flush so none are lost when the process exits.
    opik.flush_tracker()


if __name__ == "__main__":
    main()
