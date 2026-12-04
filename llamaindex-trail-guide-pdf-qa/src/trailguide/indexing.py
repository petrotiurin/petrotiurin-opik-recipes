"""Load the PDFs, embed them and persist/load a LlamaIndex vector index."""

import dotenv
from opik.config import OpikConfig
from llama_index.core import (SimpleDirectoryReader, StorageContext, VectorStoreIndex,
                              load_index_from_storage, set_global_handler)

from . import PDF_DIR, STORAGE_DIR
from .pdfgen import generate_pdfs

# Repo-root .env supplies keys without overriding variables already set in the shell.
dotenv.load_dotenv(override=False)


def enable_tracing() -> None:
    """Install Opik's LlamaIndex handler.

    Every query becomes a trace with retrieve -> embedding and synthesize -> llm spans
    (token usage and cost on the llm span). Without it nothing reaches Opik.
    skip_index_construction_trace: otherwise loading a persisted index leaves an
    "index_construction" trace open and later queries pile up inside it.
    The handler ignores OPIK_TRACK_DISABLE, so we skip installing it when tracking is off.
    """
    if OpikConfig().track_disable:
        return
    set_global_handler("opik", skip_index_construction_trace=True)


def build_index() -> VectorStoreIndex:
    """Regenerate the PDFs, embed them and persist the index to storage/."""
    generate_pdfs()
    # exclude_hidden=False: the reader skips paths with a dot-directory, which a checkout path may contain.
    reader = SimpleDirectoryReader(str(PDF_DIR), required_exts=[".pdf"], exclude_hidden=False)
    documents = reader.load_data()
    index = VectorStoreIndex.from_documents(documents)
    index.storage_context.persist(str(STORAGE_DIR))
    return index


def load_index() -> VectorStoreIndex:
    """Load the persisted index, building it first if it is missing."""
    if not (STORAGE_DIR / "docstore.json").exists():
        return build_index()
    return load_index_from_storage(StorageContext.from_defaults(persist_dir=str(STORAGE_DIR)))
