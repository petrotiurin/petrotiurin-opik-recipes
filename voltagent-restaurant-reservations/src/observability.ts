// The only file that knows tracing exists: VoltAgent's observability layer is
// plain OpenTelemetry, so an OTLP exporter pointed at Opik is the whole integration.
import { VoltAgentObservability } from "@voltagent/core";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import type { ReadableSpan, SpanExporter } from "@opentelemetry/sdk-trace-base";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import { mapToGenAI } from "./mapping.ts";

export const PROJECT_NAME = process.env.OPIK_PROJECT_NAME ?? "voltagent-restaurant-reservations";

const base = (process.env.OPIK_URL_OVERRIDE ?? "http://localhost:5173/api").replace(/\/+$/, "");

// Opik reads these headers: Comet-Workspace picks the workspace, projectName
// the project the traces land in, Authorization (optional locally) the API key.
const headers: Record<string, string> = {
  "Comet-Workspace": process.env.OPIK_WORKSPACE ?? "default",
  projectName: PROJECT_NAME,
};
if (process.env.OPIK_API_KEY) headers.Authorization = process.env.OPIK_API_KEY;

// http/protobuf encoding, which Opik's OTLP endpoint accepts (verified).
const exporter = new OTLPTraceExporter({ url: `${base}/v1/private/otel/v1/traces`, headers });

// VoltAgent names its attributes llm.model / llm.usage.* / span.type, which Opik
// does not recognize: unmapped, every span is "general" with no model, tokens or
// cost. This wrapper rewrites them to gen_ai.* just before export, giving typed
// llm/tool spans with token usage and an estimated cost. OPIK_GENAI_MAPPING=off
// skips it so you can see the unmapped result.
class GenAIMappingExporter implements SpanExporter {
  constructor(private readonly inner: SpanExporter) {}
  export(spans: ReadableSpan[], done: Parameters<SpanExporter["export"]>[1]): void {
    for (const span of spans) mapToGenAI(span.attributes as Record<string, unknown>);
    this.inner.export(spans, done);
  }
  shutdown = () => this.inner.shutdown();
  forceFlush = () => this.inner.forceFlush?.() ?? Promise.resolve();
}

const mappingOn = process.env.OPIK_GENAI_MAPPING !== "off";

// Each VoltAgent operation (agent run, llm call, tool call) becomes an Opik span.
export const observability = new VoltAgentObservability({
  serviceName: PROJECT_NAME,
  spanProcessors: [new BatchSpanProcessor(mappingOn ? new GenAIMappingExporter(exporter) : exporter)],
});
