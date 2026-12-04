import type { BaseCallbackHandler } from "@langchain/core/callbacks/base";
import { OpikCallbackHandler } from "opik-langchain";

export const PROJECT_NAME = "langchainjs-ollama-boardgame-rules";

export const trackingDisabled = () => ["true", "1"].includes((process.env.OPIK_TRACK_DISABLE ?? "").toLowerCase());

/**
 * One handler per run. Passed as a LangChain callback, it turns each chain invocation into one Opik trace
 * with a span per step (prompt, ChatOllama) in the named project.
 */
export class Tracing {
  readonly handler: OpikCallbackHandler | null;

  constructor(projectName = PROJECT_NAME) {
    // OpikCallbackHandler ignores OPIK_TRACK_DISABLE, so skip installing it to keep tests from logging traces.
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
