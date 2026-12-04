// Wires BeeAI to Opik through OpenInference + OTLP. No Opik SDK is involved:
// spans leave as OpenTelemetry and Opik's OTel endpoint turns them into traces.
import { NodeSDK } from "@opentelemetry/sdk-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-proto";
import type { ReadableSpan } from "@opentelemetry/sdk-trace-base";
import { BeeAIInstrumentation } from "@arizeai/openinference-instrumentation-beeai";
import * as beeaiFramework from "beeai-framework";

export const PROJECT_NAME = "beeai-lab-equipment-booking";

/** OPIK_TRACK_DISABLE=true turns tracing off (used by the offline tests). */
export const trackingDisabled = () => process.env.OPIK_TRACK_DISABLE === "true";

/**
 * Adds the attributes Opik's OTel mapper needs. Runs inside the exporter because ended spans are
 * immutable to SpanProcessor.onEnd, while the exporter still sees plain attribute objects.
 */
export function annotateSpans(spans: ReadableSpan[], model: string): void {
  for (const span of spans) {
    const attrs = span.attributes as Record<string, unknown>;
    const kind = attrs["openinference.span.kind"];
    if (kind === "LLM") {
      // Opik reads the provider from gen_ai.system and the model from gen_ai.request.model;
      // with both it can price the call (total_estimated_cost). BeeAI sets neither.
      attrs["gen_ai.system"] = "openai";
      attrs["gen_ai.request.model"] = model;
    }
    if (kind === "TOOL") {
      // An explicit opik.span_type overrides Opik's inferred type: tool events become tool spans.
      attrs["opik.span_type"] = "tool";
    }
  }
}

class OpikOtlpExporter extends OTLPTraceExporter {
  constructor(config: ConstructorParameters<typeof OTLPTraceExporter>[0], private readonly model: string) {
    super(config);
  }

  override export(spans: ReadableSpan[], cb: Parameters<OTLPTraceExporter["export"]>[1]): void {
    annotateSpans(spans, this.model);
    super.export(spans, cb);
  }
}

export type Tracing = { shutdown: () => Promise<void> };

export function setupTracing(model = "gpt-4o-mini"): Tracing {
  if (trackingDisabled()) return { shutdown: async () => {} };

  const base = (process.env.OPIK_URL_OVERRIDE ?? "http://localhost:5173/api").replace(/\/+$/, "");
  const headers: Record<string, string> = {
    "Comet-Workspace": process.env.OPIK_WORKSPACE ?? "default", // which workspace receives the traces
    projectName: PROJECT_NAME, // which Opik project the traces land in
  };
  if (process.env.OPIK_API_KEY) headers.Authorization = process.env.OPIK_API_KEY; // only authenticated deployments

  const instrumentation = new BeeAIInstrumentation(); // emits OpenInference spans: agent run, iterations, LLM calls, tools
  const sdk = new NodeSDK({
    // Protobuf exporter: the http/protobuf OTLP format Opik's endpoint ingests.
    traceExporter: new OpikOtlpExporter({ url: `${base}/v1/private/otel/v1/traces`, headers }, model),
    instrumentations: [instrumentation],
  });
  sdk.start();
  // BeeAI is already loaded by the time the hook could see it, so patch the module explicitly.
  instrumentation.manuallyInstrument(beeaiFramework);

  // shutdown() flushes the batch span processor; without it the last spans never reach Opik.
  return { shutdown: () => sdk.shutdown() };
}
