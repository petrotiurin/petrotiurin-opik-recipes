import type { Application, CriterionId, CriterionScore, Decision, Eligibility, Review } from './shared';

export const SERVICE_AREAS = ['Eastfield', 'Northgate'];
export const MAX_REQUEST = 10_000;

/** Weights sum to 1; each criterion is scored 0-5 by the model. */
export const RUBRIC: { id: CriterionId; weight: number; question: string }[] = [
  { id: 'impact', weight: 0.35, question: 'How many residents benefit, and how directly?' },
  { id: 'feasibility', weight: 0.25, question: 'Is there a credible plan, venue and team?' },
  { id: 'budget', weight: 0.2, question: 'Is the budget itemised and proportionate to the ask?' },
  { id: 'community', weight: 0.2, question: 'Is there evidence of local backing or partnership?' },
];

/** Deterministic screening rules. Pure: the activity adds the (flaky) registry lookup around it. */
export function checkRules(app: Application): Eligibility {
  const reasons: string[] = [];
  if (!app.registeredNonprofit) reasons.push('applicant is not a registered nonprofit');
  if (!SERVICE_AREAS.includes(app.serviceArea)) reasons.push(`${app.serviceArea} is outside the fund's service area`);
  if (app.requestedAmount > MAX_REQUEST) reasons.push(`request exceeds the ${MAX_REQUEST} cap`);
  return { eligible: reasons.length === 0, reasons };
}

export function decide(total: number): Decision {
  if (total >= 70) return 'fund';
  if (total >= 45) return 'waitlist';
  return 'decline';
}

/** Combine per-criterion scores into a weighted 0-100 total. Throws if the model skipped a criterion. */
export function buildReview(scores: CriterionScore[]): Review {
  let total = 0;
  for (const { id, weight } of RUBRIC) {
    const found = scores.find((s) => s.criterion === id);
    if (!found || typeof found.score !== 'number') throw new Error(`Model response is missing criterion "${id}"`);
    total += (Math.min(5, Math.max(0, found.score)) / 5) * weight * 100;
  }
  total = Math.round(total);
  return { scores, total, decision: decide(total) };
}
