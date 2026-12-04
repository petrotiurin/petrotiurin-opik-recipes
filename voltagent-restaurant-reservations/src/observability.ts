// The only file that knows tracing exists: VoltAgent's observability layer is
// plain OpenTelemetry, so an OTLP exporter pointed at Opik is the whole integration.
import { VoltAgentObservability } from "@voltagent/core";
import { BatchSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";

export const PROJECT_NAME = process.env.OPIK_PROJECT_NAME ?? "voltagent-restaurant-reservations";

const base = (process.env.OPIK_URL_OVERRIDE ?? "http://localhost:5173/api").replace(/\/+$/, "");

// Opik reads these headers: Comet-Workspace picks the workspace, projectName
// the project the traces land in, Authorization (optional locally) the API key.
const headers: Record<string, string> = {
  "Comet-Workspace": process.env.OPIK_WORKSPACE ?? "default",
  projectName: PROJECT_NAME,
};
if (process.env.OPIK_API_KEY) headers.Authorization = process.env.OPIK_API_KEY;

// http/protobuf, not http/json: Opik's OTLP endpoint rejects the JSON encoding
// of these spans with 400 "Cannot find field: schemaUrl".
const exporter = new OTLPTraceExporter({ url: `${base}/v1/private/otel/v1/traces`, headers });

// Each VoltAgent operation (agent run, llm call, tool call) becomes an Opik span.
export const observability = new VoltAgentObservability({
  serviceName: PROJECT_NAME,
  spanProcessors: [new BatchSpanProcessor(exporter)],
});
