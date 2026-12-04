// Mastra instance wired to Opik through Mastra's observability layer.
import { Mastra } from "@mastra/core/mastra";
import { Observability } from "@mastra/observability";
import { OtelExporter } from "@mastra/otel-exporter";
import { PinoLogger } from "@mastra/loggers";
import { LibSQLStore } from "@mastra/libsql";
import { makeBankingAgent, } from "./agent.ts";
import type { Ledger } from "./tools.ts";

export const PROJECT = process.env.OPIK_PROJECT_NAME ?? "mastra-banking-agent";

export function makeMastra(ledger: Ledger) {
  const opikBase = (process.env.OPIK_URL_OVERRIDE ?? "http://localhost:5173/api").replace(/\/+$/, "");
  const tracingOff = process.env.OPIK_TRACK_DISABLE === "true";

  // Opik's OTLP endpoint needs the workspace header; Authorization is only for
  // authenticated deployments. projectName routes spans to this Opik project
  // (without it they land in "Default Project").
  const headers: Record<string, string> = {
    "Comet-Workspace": process.env.OPIK_WORKSPACE ?? "default",
    projectName: PROJECT,
  };
  if (process.env.OPIK_API_KEY) headers.Authorization = process.env.OPIK_API_KEY;

  return new Mastra({
    agents: { bankingAgent: makeBankingAgent(ledger) },
    storage: new LibSQLStore({ id: "memory-store", url: ":memory:" }),
    logger: new PinoLogger({ name: "Mastra", level: "warn" }),
    // The OtelExporter turns Mastra's agent/LLM/tool spans into OTel spans and
    // POSTs them to Opik: invoke_agent -> agent_step -> chat + execute_tool.
    // Omitting `observability` means nothing is sent.
    observability: tracingOff
      ? undefined
      : new Observability({
          configs: {
            default: {
              serviceName: PROJECT,
              exporters: [
                new OtelExporter({
                  provider: {
                    custom: {
                      endpoint: `${opikBase}/v1/private/otel/v1/traces`,
                      // http/json is rejected by Opik (400 "Cannot find field: schemaUrl"); protobuf works.
                      protocol: "http/protobuf",
                      headers,
                    },
                  },
                }),
              ],
            },
          },
        }),
  });
}
