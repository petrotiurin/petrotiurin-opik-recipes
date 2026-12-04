/**
 * Registered in the worker via `interceptors.workflowModules`. Runs inside the
 * workflow sandbox: reads the trace context the client put in the workflow
 * headers and forwards it to each activity call. Without it the worker's
 * spans would start a fresh trace instead of joining the client's.
 */
import type { WorkflowInterceptorsFactory } from '@temporalio/workflow';
import {
  OpenTelemetryInboundInterceptor,
  OpenTelemetryInternalsInterceptor,
  OpenTelemetryOutboundInterceptor,
} from '@temporalio/interceptors-opentelemetry/lib/workflow';

export const interceptors: WorkflowInterceptorsFactory = () => ({
  inbound: [new OpenTelemetryInboundInterceptor()],
  outbound: [new OpenTelemetryOutboundInterceptor()],
  internals: [new OpenTelemetryInternalsInterceptor()],
});
