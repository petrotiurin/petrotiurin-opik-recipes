import { describe, expect, it } from 'vitest';
import { buildReview, checkRules, decide } from '../src/rubric';
import { tracedChat } from '../src/llm';
import type { Application } from '../src/shared';
import apps from '../data/applications.json';

const scores = (n: number) =>
  (['impact', 'feasibility', 'budget', 'community'] as const).map((criterion) => ({ criterion, score: n, reason: '' }));

describe('screening rules', () => {
  it('passes the registered, in-area, in-budget application', () => {
    expect(checkRules(apps[0] as Application)).toEqual({ eligible: true, reasons: [] });
  });
  it('lists every reason an application fails', () => {
    const r = checkRules(apps[2] as Application);
    expect(r.eligible).toBe(false);
    expect(r.reasons).toHaveLength(2); // not a nonprofit, over the cap
  });
});

describe('scoring', () => {
  it('weights criteria into a 0-100 total and maps it to a decision', () => {
    expect(buildReview(scores(5)).total).toBe(100);
    expect(buildReview(scores(3))).toMatchObject({ total: 60, decision: 'waitlist' });
    expect(decide(70)).toBe('fund');
    expect(decide(10)).toBe('decline');
  });
  it('rejects a model response that skips a criterion', () => {
    expect(() => buildReview(scores(4).slice(1))).toThrow(/impact/);
  });
});

describe('traced LLM call', () => {
  it('works with no tracer provider registered (tracing off)', async () => {
    const client = {
      chat: { completions: { create: async () => ({ model: 'stub', choices: [{ message: { content: 'hi' } }], usage: null }) } },
    };
    // No provider is registered in tests, so the OTel API is a no-op and the wrapper just returns the text.
    await expect(tracedChat(client as never, 'stub-call', [{ role: 'user', content: 'x' }])).resolves.toBe('hi');
  });
});
