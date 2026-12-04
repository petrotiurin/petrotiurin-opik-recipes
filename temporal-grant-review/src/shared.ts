export const TASK_QUEUE = 'grant-review';

export interface Application {
  id: string;
  applicant: string;
  contact: string;
  registeredNonprofit: boolean;
  serviceArea: string;
  requestedAmount: number;
  title: string;
  summary: string;
}

export interface Eligibility {
  eligible: boolean;
  reasons: string[]; // why the application failed; empty when eligible
}

export type CriterionId = 'impact' | 'feasibility' | 'budget' | 'community';

/** One rubric criterion as scored by the model: 0-5 plus a one-line reason. */
export interface CriterionScore {
  criterion: CriterionId;
  score: number;
  reason: string;
}

export type Decision = 'fund' | 'waitlist' | 'decline';

export interface Review {
  scores: CriterionScore[];
  total: number; // weighted, 0-100
  decision: Decision;
}

export interface ReviewResult {
  applicationId: string;
  eligibility: Eligibility;
  review: Review | null; // null when screening rejected the application
  decision: Decision;
  letter: string;
}
