import { proxyActivities, sleep } from '@temporalio/workflow';
import type * as activities from './activities';
import type { Application, ReviewResult } from './shared';

const { screenEligibility, scoreApplication, draftDecisionLetter } = proxyActivities<typeof activities>({
  startToCloseTimeout: '1 minute',
  retry: { initialInterval: '1 second', backoffCoefficient: 1.5, maximumAttempts: 5 },
});

/**
 * Review one grant application. Each step is an activity that Temporal persists
 * and retries on its own, so a retried screening never repeats a paid LLM call.
 */
export async function reviewApplication(app: Application): Promise<ReviewResult> {
  const eligibility = await screenEligibility(app); // fails once, retried by policy
  const review = eligibility.eligible ? await scoreApplication(app) : null; // ineligible: skip the model
  await sleep('2 seconds'); // durable timer standing in for a panel's cooling-off period
  const letter = await draftDecisionLetter(app, eligibility, review);
  return {
    applicationId: app.id,
    eligibility,
    review,
    decision: review?.decision ?? 'decline',
    letter,
  };
}
