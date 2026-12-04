import { ChatOllama } from "@langchain/ollama";
import type { Document } from "@langchain/core/documents";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { RunnableLambda, type Runnable, type RunnableConfig } from "@langchain/core/runnables";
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

export function sourceLabel(d: Document): string {
  const heading = /(?:^|\s)##\s+(.+)$/m.exec(d.pageContent)?.[1] ?? "intro";
  return `${d.metadata.game} / ${heading}`;
}

export function makeModel(): BaseChatModel {
  // temperature 0 keeps a 1B model's answers repeatable between runs.
  return new ChatOllama({ baseUrl: settings.ollamaBaseUrl, model: settings.chatModel, temperature: 0 });
}

export type Retriever = Runnable<string, Document[]>;

export function storeRetriever(store: Store, k = settings.topK): Retriever {
  return store.asRetriever(k);
}

export interface Answer {
  answer: string;
  /** "Game / Section" label of each retrieved chunk, in rank order. */
  sources: string[];
}

/**
 * question -> retrieve excerpts -> prompt -> local chat model -> { answer, sources }.
 * `config` carries the Opik callback handler: forwarding it to the retriever and the generation step keeps their
 * runs inside one trace. Dropping it would leave the retriever (tool span) and ChatOllama (llm span) untraced.
 */
export function buildChain(retriever: Retriever, model: BaseChatModel = makeModel()) {
  const generate = PROMPT.pipe(model).pipe(new StringOutputParser());
  return RunnableLambda.from(async (question: string, config?: RunnableConfig): Promise<Answer> => {
    const docs = await retriever.invoke(question, config);
    const answer = await generate.invoke({ context: formatContext(docs), question }, config);
    return { answer, sources: docs.map(sourceLabel) };
  }).withConfig({ runName: "ask_boardgame_rules" });
}
