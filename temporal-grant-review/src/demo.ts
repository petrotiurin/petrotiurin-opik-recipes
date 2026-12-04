/**
 * Self-contained demo: starts a local Temporal dev server, spawns the worker as
 * a separate OS process, reviews every application in data/ as the client, then
 * flushes both processes' spans and shuts everything down.
 */
import './env';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { SpanStatusCode, trace } from '@opentelemetry/api';
import { Client } from '@temporalio/client';
import { OpenTelemetryWorkflowClientInterceptor } from '@temporalio/interceptors-opentelemetry';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { requireEnv } from './env';
import { OPIK_PROJECT_NAME, setupTracing } from './otel';
import { TASK_QUEUE, type Application } from './shared';
import type { reviewApplication } from './workflows';

const PORT = Number(process.env.TEMPORAL_DEV_PORT ?? 7233);

function startWorkerProcess(address: string): Promise<ChildProcess> {
  const tsxBin = path.join(__dirname, '..', 'node_modules', '.bin', 'tsx');
  const child = spawn(tsxBin, [path.join(__dirname, 'worker.ts')], {
    env: { ...process.env, TEMPORAL_ADDRESS: address },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve, reject) => {
    child.stdout!.on('data', (chunk: Buffer) => {
      process.stdout.write(`[worker] ${chunk}`);
      if (chunk.toString().includes('WORKER_READY')) resolve(child);
    });
    child.on('exit', (code) => reject(new Error(`Worker exited early with code ${code}`)));
  });
}

async function main() {
  requireEnv('OPENAI_API_KEY');
  const apps: Application[] = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'applications.json'), 'utf8'));
  // The client process's own exporter: the client's half of every trace.
  const { provider } = setupTracing('grant-client');

  console.log('Starting local Temporal dev server (downloads on first run)...');
  const env = await TestWorkflowEnvironment.createLocal({ server: { port: PORT } });
  const address = `127.0.0.1:${PORT}`;
  const worker = await startWorkerProcess(address);

  // The client interceptor injects the active trace context into the workflow
  // headers; the worker continues the same trace from there.
  const client = new Client({
    connection: env.connection,
    interceptors: { workflow: [new OpenTelemetryWorkflowClientInterceptor()] },
  });
  const tracer = trace.getTracer('grant-client');

  try {
    for (const app of apps) {
      console.log(`\n=== ${app.id}: ${app.title}`);
      // Root span of the trace, opened in the client process; every worker span nests below it.
      await tracer.startActiveSpan(`review:${app.id}`, async (span) => {
        try {
          span.setAttributes({ 'input.value': JSON.stringify(app), 'input.mime_type': 'application/json' });
          const handle = await client.workflow.start<typeof reviewApplication>('reviewApplication', {
            taskQueue: TASK_QUEUE,
            workflowId: `${app.id}-${Date.now()}`,
            args: [app],
          });
          const result = await handle.result();
          span.setAttributes({ 'output.value': JSON.stringify(result), 'output.mime_type': 'application/json' });
          span.setStatus({ code: SpanStatusCode.OK });
          const score = result.review ? `score ${result.review.total}` : `ineligible: ${result.eligibility.reasons.join('; ')}`;
          console.log(`Decision: ${result.decision} (${score})\n${result.letter}`);
        } catch (err) {
          span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
          throw err;
        } finally {
          span.end();
        }
      });
    }
  } finally {
    console.log('\nShutting down...');
    worker.kill('SIGINT'); // worker drains, then flushes its spans to Opik
    await new Promise((resolve) => worker.once('exit', resolve));
    await provider.shutdown(); // flush the client's spans: without this the root span never arrives
    await env.teardown();
  }
  console.log(`Done. Open the "${OPIK_PROJECT_NAME}" project in Opik.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
