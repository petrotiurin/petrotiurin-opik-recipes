import { OllamaEmbeddings } from "@langchain/ollama";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import type { Document } from "@langchain/core/documents";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { settings } from "./config.js";

export function makeEmbeddings(): EmbeddingsInterface {
  return new OllamaEmbeddings({ baseUrl: settings.ollamaBaseUrl, model: settings.embedModel });
}

/** In-memory vector store: the whole index lives in this process, rebuilt on every run. */
export async function buildStore(chunks: Document[], embeddings: EmbeddingsInterface = makeEmbeddings()) {
  return MemoryVectorStore.fromDocuments(chunks, embeddings);
}

export type Store = Awaited<ReturnType<typeof buildStore>>;
