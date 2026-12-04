import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { Resource } from '@opentelemetry/resources';
import { BatchSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { NodeTracerProvider } from '@opentelemetry/sdk-trace-node';
import { ATTR_SERVICE_NAME } from '@opentelemetry/semantic-conventions';

export const OPIK_PROJECT_NAME = process.env.OPIK_PROJECT_NAME ?? 'temporal-grant-review';

/**
 * OTLP exporter pointed at Opik's OpenTelemetry endpoint. Both processes build
 * one with the SAME projectName header, otherwise the halves of a trace would
 * land in different projects and never join.
 */
export function createOpikExporter(): OTLPTraceExporter {
  const base = (process.env.OPIK_URL_OVERRIDE ?? 'http://localhost:5173/api/').replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Comet-Workspace': process.env.OPIK_WORKSPACE ?? 'default',
    projectName: OPIK_PROJECT_NAME, // selects the Opik project the spans land in
  };
  if (process.env.OPIK_API_KEY) headers.Authorization = process.env.OPIK_API_KEY; // only for authenticated deployments
  return new OTLPTraceExporter({ url: `${base}/v1/private/otel/v1/traces`, headers });
}

/**
 * Register a tracer provider for this process. Without one, the OTel API is a
 * no-op, so activities and tests run untraced. The service name labels which
 * process emitted each span.
 */
export function setupTracing(serviceName: string) {
  const exporter = createOpikExporter();
  const resource = new Resource({ [ATTR_SERVICE_NAME]: serviceName });
  const provider = new NodeTracerProvider({ resource });
  provider.addSpanProcessor(new BatchSpanProcessor(exporter));
  provider.register();
  return { provider, exporter, resource };
}
