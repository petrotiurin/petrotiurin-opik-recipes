import type { Opik } from "opik";

export interface TurnRecord {
  conversationId: string;
  turn: number;
  traceId: string;
}

export interface CostRow extends TurnRecord {
  costUsd: number | undefined;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Reads each turn's cost back from Opik. The server prices llm spans after ingestion
 * and sums them onto the trace as totalEstimatedCost, so poll briefly until it appears.
 */
export async function fetchTurnCosts(opik: Opik, project: string, turns: TurnRecord[]): Promise<CostRow[]> {
  let rows: CostRow[] = turns.map((t) => ({ ...t, costUsd: undefined }));
  for (let attempt = 0; attempt < 6; attempt++) {
    const traces = await opik.searchTraces({ projectName: project, maxResults: 200, truncate: true });
    const byId = new Map(traces.map((t) => [t.id, t.totalEstimatedCost]));
    rows = turns.map((t) => ({ ...t, costUsd: byId.get(t.traceId) }));
    if (rows.every((r) => r.costUsd !== undefined && r.costUsd > 0)) break;
    await sleep(2000);
  }
  return rows;
}

/** Plain-text table: cost per turn plus a total per conversation. */
export function formatCostTable(rows: CostRow[]): string {
  const money = (n: number | undefined) => (n === undefined ? "n/a" : `$${n.toFixed(6)}`);
  const lines = ["conversation            turn  cost"];
  const totals = new Map<string, number>();
  for (const r of rows) {
    lines.push(`${r.conversationId.padEnd(24)}${String(r.turn).padEnd(6)}${money(r.costUsd)}`);
    totals.set(r.conversationId, (totals.get(r.conversationId) ?? 0) + (r.costUsd ?? 0));
  }
  for (const [id, total] of totals) lines.push(`${id.padEnd(24)}all   ${money(total)}`);
  return lines.join("\n");
}
