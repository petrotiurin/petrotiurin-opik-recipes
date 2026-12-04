import type { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import { OpikCallbackHandler } from "opik-langchain";

export const PROJECT_NAME = "langchainjs-ollama-boardgame-rules";

export const trackingDisabled = () => ["true", "1"].includes((process.env.OPIK_TRACK_DISABLE ?? "").toLowerCase());

/**
 * One handler per run, passed as a LangChain callback. Each chain invocation becomes one Opik trace in the named
 * project: a tool span for the retriever, an llm span for ChatOllama (model name, tokens) and general spans between.
 * No cost appears: Opik has no price for a local model. Nothing here needs a cloud LLM key.
 */
export class Tracing {
  readonly handler: OpikCallbackHandler | null;

  constructor(projectName = PROJECT_NAME) {
    // With OPIK_TRACK_DISABLE set, don't create an Opik client at all: offline tests then log nothing.
    this.handler = trackingDisabled() ? null : new OpikCallbackHandler({ projectName });
  }

  get callbacks(): BaseCallbackHandler[] {
    return this.handler ? [this.handler] : [];
  }

  /** Traces are sent in the background; without this a short script can exit before they are delivered. */
  async flush(): Promise<void> {
    await this.handler?.flushAsync();
  }
}
