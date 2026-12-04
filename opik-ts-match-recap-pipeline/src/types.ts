export interface TeamScore {
  name: string;
  score: number;
}

export interface MatchEvent {
  minute: number;
  team: string;
  player: string;
  kind: string;
}

/** Box score for one fictional league match. */
export interface Match {
  id: string;
  league: string;
  venue: string;
  home: TeamScore;
  away: TeamScore;
  /** Length budget for this fixture's recap (e.g. a push-notification slot). */
  maxWords: number;
  events: MatchEvent[];
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface LlmResult {
  text: string;
  /** Resolved model snapshot reported by the provider. */
  model: string;
  usage: Usage;
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

/** Minimal chat client, so tests can stub the model. */
export interface LlmClient {
  complete(model: string, messages: ChatMessage[]): Promise<LlmResult>;
}

export interface GuardrailResult {
  passed: boolean;
  wordCount: number;
  violations: string[];
}

export interface ToneResult {
  tone: "ok" | "too_harsh" | "too_flat";
  score: number;
  reason: string;
}
