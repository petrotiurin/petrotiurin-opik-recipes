/**
 * The worker process: runs the workflow code and the activities (including the
 * OpenAI calls) and exports its own spans to Opik. Run it standalone with
 * `npm run worker` against any Temporal server (TEMPORAL_ADDRESS), or let the
 * demo spawn it.
 */
import './env';
import { NativeConnection, Worker } from '@temporalio/worker';
import {
  OpenTelemetryActivityInboundInterceptor,
  OpenTelemetryActivityOutboundInterceptor,
  makeWorkflowExporter,
} from '@temporalio/interceptors-opentelemetry';
import * as activities from './activities';
import { setupTracing } from './otel';
import { TASK_QUEUE } from './shared';

async function main() {
  // This process's own OTLP exporter: the worker's half of the trace.
  const { provider, exporter, resource } = setupTracing('grant-worker');
  const address = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';
  const connection = await NativeConnection.connect({ address });

  const worker = await Worker.create({
    connection,
    taskQueue: TASK_QUEUE,
    workflowsPath: require.resolve('./workflows'),
    activities,
    // Workflow code runs in a sandbox with no network, so its spans leave through a sink.
    sinks: { exporter: makeWorkflowExporter(exporter, resource) },
    interceptors: {
      workflowModules: [require.resolve('./workflow-interceptors')],
      // One RunActivity span per attempt, parented on the workflow's context:
      // this is why the failed and the successful attempt appear separately.
      activity: [
        (ctx) => ({
          inbound: new OpenTelemetryActivityInboundInterceptor(ctx),
          outbound: new OpenTelemetryActivityOutboundInterceptor(ctx),
        }),
      ],
    },
  });

  console.log(`WORKER_READY on ${address}, task queue "${TASK_QUEUE}"`);
  await worker.run(); // until SIGINT/SIGTERM
  await connection.close();
  await provider.shutdown(); // flush the worker's spans to Opik; skipping this loses the last batch
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
