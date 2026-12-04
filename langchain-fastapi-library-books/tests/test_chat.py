import os

os.environ["OPIK_TRACK_DISABLE"] = "true"

from fastapi.testclient import TestClient  # noqa: E402
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel  # noqa: E402
from langchain_core.messages import AIMessage  # noqa: E402

from library_chat.api import create_app  # noqa: E402
from library_chat.catalogue import format_books, load_catalogue, search_catalogue, tokens  # noqa: E402
from library_chat.service import ChatService  # noqa: E402


def fake_service(*replies: str) -> ChatService:
    llm = GenericFakeChatModel(messages=iter([AIMessage(r) for r in replies]))
    return ChatService(llm=llm)


def test_catalogue_loads_and_is_fictional_data():
    books = load_catalogue()
    assert len(books) >= 12 and all({"title", "status", "genres"} <= b.keys() for b in books)


def test_search_ranks_genre_matches_first():
    # search_catalogue is @track-ed; with tracking disabled it is a plain function call.
    top = search_catalogue("cozy mystery by the sea", load_catalogue())
    assert top[0]["id"] == "LB-101"


def test_search_returns_nothing_for_unknown_topic():
    assert search_catalogue("quantum plumbing", load_catalogue()) == []
    assert "no matching" in format_books([])


def test_tokens_drop_stopwords():
    assert tokens("I want a book about the sea") == {"sea"}


def test_followup_query_includes_earlier_turns():
    svc = fake_service("one", "two")
    svc.answer("s", "cozy mystery please")
    from langchain_core.messages import HumanMessage

    assert "cozy" in svc.retrieval_query(svc.histories["s"], "something shorter")
    assert isinstance(svc.histories["s"][0], HumanMessage)


def test_chat_endpoint_keeps_history_per_session():
    svc = fake_service("A", "B", "C")
    client = TestClient(create_app(svc))
    assert client.post("/chat", json={"message": "funny books", "session_id": "x"}).json()["reply"] == "A"
    client.post("/chat", json={"message": "shorter", "session_id": "x"})
    client.post("/chat", json={"message": "hello", "session_id": "y"})
    assert len(svc.histories["x"]) == 4 and len(svc.histories["y"]) == 2


def test_chat_endpoint_rejects_empty_message():
    client = TestClient(create_app(fake_service()))
    assert client.post("/chat", json={"message": "", "session_id": "x"}).status_code == 422
