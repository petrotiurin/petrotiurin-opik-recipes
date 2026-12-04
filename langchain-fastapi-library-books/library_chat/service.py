"""The chat service: per-session memory plus a string-in/string-out LangChain chain, traced with Opik."""
import os

from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import RunnableLambda
from opik.integrations.langchain import OpikTracer

from library_chat.catalogue import format_books, load_catalogue, search_catalogue

PROJECT_NAME = "langchain-fastapi-library-books"

SYSTEM_PROMPT = """You are the book-recommendation assistant for the Harbourgate Public Library.
Recommend only books from the "Catalogue matches" list below, never invent titles.
Mention whether each book is available or checked out. Keep replies to 3 sentences or fewer.
If nothing matches, say so and suggest the visitor ask a librarian at the desk.

Catalogue matches for this turn:
{books}"""

PROMPT = ChatPromptTemplate.from_messages(
    [("system", SYSTEM_PROMPT), MessagesPlaceholder("history"), ("human", "{message}")]
)


class ChatService:
    """Holds each visitor's history so follow-ups like "something shorter" make sense."""

    def __init__(self, llm=None, catalogue: list[dict] | None = None):
        if llm is None:
            from langchain_openai import ChatOpenAI

            llm = ChatOpenAI(model="gpt-4o-mini", temperature=0)
        self.llm = llm
        self.catalogue = catalogue if catalogue is not None else load_catalogue()
        self.histories: dict[str, list] = {}

    def retrieval_query(self, history: list, message: str) -> str:
        """Fold earlier visitor messages in, so a vague follow-up still carries the topic."""
        earlier = [m.content for m in history if isinstance(m, HumanMessage)]
        return " ".join(earlier + [message])

    def build_chain(self, history: list):
        def retrieve(message: str) -> dict:
            query = self.retrieval_query(history, message)
            # Calling the @track-ed search nests it under this chain run as a tool span.
            books = search_catalogue(query, self.catalogue)
            return {"message": message, "history": history, "books": format_books(books)}

        # Root input and output are plain strings, so the thread view reads as a transcript.
        return RunnableLambda(retrieve).with_config(run_name="retrieve") | PROMPT | self.llm | StrOutputParser()

    def answer(self, session_id: str, message: str) -> str:
        history = self.histories.setdefault(session_id, [])
        # thread_id groups every turn with the same session_id into one Opik thread.
        tracer = OpikTracer(
            project_name=os.environ.get("OPIK_PROJECT_NAME", PROJECT_NAME),
            thread_id=session_id,
            tags=["library-chat"],
        )
        reply = self.build_chain(history).invoke(
            message, config={"callbacks": [tracer], "run_name": "library-chat-turn"}
        )
        history.extend([HumanMessage(message), AIMessage(reply)])
        return reply
