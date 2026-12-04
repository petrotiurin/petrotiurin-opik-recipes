import { activityInfo } from '@temporalio/activity';
import OpenAI from 'openai';
import './env';
import { MODEL, tracedChat } from './llm';
import { RUBRIC, buildReview, checkRules } from './rubric';
import type { Application, CriterionScore, Decision, Eligibility, Review } from './shared';

// A local proxy variable on some machines must not redirect the example: use the public API.
delete process.env.OPENAI_BASE_URL;
const openai = new OpenAI();

// --- Activity 1: screen eligibility (rules + a flaky registry lookup) -------

export async function screenEligibility(app: Application): Promise<Eligibility> {
  // Deliberate transient failure on the first attempt, as a flaky charity-registry
  // service would. Temporal retries it; Opik shows two RunActivity spans under
  // the same trace: the first errored (error_info), the second clean.
  if (activityInfo().attempt === 1) {
    throw new Error('Charity registry unavailable: connection reset (transient, will succeed on retry)');
  }
  return checkRules(app);
}

// --- Activity 2: score the application against the rubric with the LLM ------

export async function scoreApplication(app: Application): Promise<Review> {
  const rubric = RUBRIC.map((r) => `- ${r.id} (weight ${r.weight}): ${r.question}`).join('\n');
  const content = await tracedChat(
    openai,
    'score-application',
    [
      {
        role: 'system',
        content:
          'You review community-grant applications. Score each rubric criterion from 0 (absent) to 5 ' +
          '(excellent) using only what the application says; do not reward ambition without a plan.\n' +
          `Rubric:\n${rubric}\n` +
          'Reply with JSON: {"scores": [{"criterion": "impact"|"feasibility"|"budget"|"community", ' +
          '"score": number, "reason": string}]} with exactly one entry per criterion.',
      },
      { role: 'user', content: JSON.stringify(app) },
    ],
    true,
  );
  const parsed = JSON.parse(content) as { scores: CriterionScore[] };
  return buildReview(parsed.scores);
}

// --- Activity 3: draft the decision letter with the LLM ---------------------

export async function draftDecisionLetter(
  app: Application,
  eligibility: Eligibility,
  review: Review | null,
): Promise<string> {
  const decision: Decision = review?.decision ?? 'decline';
  return await tracedChat(openai, 'draft-decision-letter', [
    {
      role: 'system',
      content:
        'You write decision letters for a small community fund. Be warm and plain, under 140 words, ' +
        'no subject line. State the decision (fund / waitlist / decline) in the first sentence. ' +
        'For decline or waitlist, give the concrete reasons from the input. Do not promise anything not in the input.',
    },
    {
      role: 'user',
      content: JSON.stringify({
        applicant: app.applicant,
        contact: app.contact,
        project: app.title,
        requestedAmount: app.requestedAmount,
        decision,
        ineligibleReasons: eligibility.reasons,
        scores: review?.scores ?? [],
        total: review?.total ?? null,
        model: MODEL,
      }),
    },
  ]);
}
