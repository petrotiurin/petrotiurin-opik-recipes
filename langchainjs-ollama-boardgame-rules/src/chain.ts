import { ChatOllama } from "@langchain/ollama";
import type { Document } from "@langchain/core/documents";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda, RunnableSequence } from "@langchain/core/runnables";
import { settings } from "./config.js";
import type { Store } from "./store.js";

export const PROMPT = ChatPromptTemplate.fromMessages([
  [
    "system",
    `You are the rules referee for a board game cafe. Answer using ONLY the rulebook excerpts below.
If the excerpts do not contain the answer, reply exactly: "The rulebooks don't cover that."
Name the game you are talking about and keep the answer under three sentences.

Rulebook excerpts:
{context}`,
  ],
  ["human", "{question}"],
]);

export function formatContext(docs: Document[]): string {
  return docs.map((d, i) => `(${i + 1}) ${d.pageContent}`).join("\n\n");
}

export function makeModel(): BaseChatModel {
  // temperature 0 keeps a 1B model's answers repeatable between runs.
  return new ChatOllama({ baseUrl: settings.ollamaBaseUrl, model: settings.chatModel, temperature: 0 });
}

export type Retriever = (question: string) => Promise<Document[]>;

export function storeRetriever(store: Store, k = settings.topK): Retriever {
  return (question) => store.similaritySearch(question, k);
}

/** question -> retrieve excerpts -> prompt -> local chat model -> plain string. */
export function buildChain(retrieve: Retriever, model: BaseChatModel = makeModel()) {
  return RunnableSequence.from([
    {
      context: RunnableLambda.from(retrieve).pipe(RunnableLambda.from(formatContext)),
      question: (q: string) => q,
    },
    PROMPT,
    model,
    new StringOutputParser(),
  ]);
}
