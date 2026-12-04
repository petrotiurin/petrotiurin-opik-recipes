import { SpanStatusCode, trace } from '@opentelemetry/api';
import type OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

export const MODEL = 'gpt-4o-mini';
const tracer = trace.getTracer('grant-review-llm');

/**
 * One chat completion wrapped in a child OTel span. Inside an activity the
 * active context is the RunActivity span, so this span nests under it, then
 * under the workflow, then under the client's span: one tree across processes.
 * The gen_ai.* attributes are what Opik reads to type the span as an LLM call
 * and compute token usage and cost; without them it is a plain general span.
 */
export async function tracedChat(
  client: Pick<OpenAI, 'chat'>,
  name: string,
  messages: ChatCompletionMessageParam[],
  json = false,
): Promise<string> {
  return await tracer.startActiveSpan(name, async (span) => {
    try {
      const response = await client.chat.completions.create({
        model: MODEL,
        messages,
        ...(json ? { response_format: { type: 'json_object' as const } } : {}),
      });
      const content = response.choices[0]?.message?.content ?? '';
      const usage = response.usage;
      span.setAttributes({
        'openinference.span.kind': 'LLM',
        'gen_ai.operation.name': 'chat',
        'gen_ai.system': 'openai',
        'gen_ai.provider.name': 'openai',
        'gen_ai.request.model': MODEL,
        'gen_ai.response.model': response.model,
        'input.value': JSON.stringify({ messages }),
        'input.mime_type': 'application/json',
        'output.value': content,
        'output.mime_type': json ? 'application/json' : 'text/plain',
        ...(usage
          ? {
              'gen_ai.usage.input_tokens': usage.prompt_tokens,
              'gen_ai.usage.output_tokens': usage.completion_tokens,
              'llm.token_count.total': usage.total_tokens,
            }
          : {}),
      });
      span.setStatus({ code: SpanStatusCode.OK });
      return content;
    } catch (err) {
      // An ERROR status plus the recorded exception is what Opik shows as error_info on the span.
      span.setStatus({ code: SpanStatusCode.ERROR, message: String(err) });
      span.recordException(err as Error);
      throw err;
    } finally {
      span.end();
    }
  });
}
