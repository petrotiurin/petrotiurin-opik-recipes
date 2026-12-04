"""FastAPI app: POST /chat takes {message, session_id} and returns {reply, session_id}."""
from dotenv import load_dotenv
from fastapi import FastAPI
from pydantic import BaseModel, Field

from library_chat.service import ChatService


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)
    session_id: str = Field(min_length=1)


def create_app(service: ChatService | None = None) -> FastAPI:
    load_dotenv(override=False)  # walks up to the repo-root .env; shell values win
    service = service or ChatService()
    app = FastAPI(title="Harbourgate Library chat")

    @app.get("/health")
    def health() -> dict:
        return {"ok": True}

    @app.post("/chat")
    def chat(req: ChatRequest) -> dict:
        return {"reply": service.answer(req.session_id, req.message), "session_id": req.session_id}

    return app
