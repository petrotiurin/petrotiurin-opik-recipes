import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export type Window = "peak" | "offpeak";

export interface Plan {
  name: string;
  description: string;
  rates_eur_per_kwh: Record<Window, number>;
  offpeak_window?: string;
  standing_charge_eur_per_day: number;
}

export interface Appliance {
  label: string;
  kwh_per_hour: number;
  shiftable: boolean;
}

export interface Household {
  name: string;
  occupants: number;
  home: string;
  plan: string;
  monthly_kwh: number;
  appliances: string[];
  notes: string;
}

function load<T>(file: string): T {
  const url = new URL(`../data/${file}`, import.meta.url);
  return JSON.parse(readFileSync(fileURLToPath(url), "utf8")) as T;
}

export const plans = load<{ plans: Record<string, Plan> }>("tariffs.json").plans;
export const appliances = load<{ appliances: Record<string, Appliance> }>("appliances.json").appliances;
export const households = load<{ households: Record<string, Household> }>("households.json").households;

export interface CostEstimate {
  appliance: string;
  window: Window;
  rate_eur_per_kwh: number;
  kwh_per_week: number;
  eur_per_week: number;
  eur_per_month: number;
}

/** Running cost of one appliance on a given plan; a month is 52/12 weeks. */
export function estimateRunningCost(
  plan: Plan,
  applianceId: string,
  hoursPerWeek: number,
  window: Window,
): CostEstimate | { error: string } {
  const appliance = appliances[applianceId];
  if (!appliance) {
    return { error: `Unknown appliance '${applianceId}'. Known: ${Object.keys(appliances).join(", ")}` };
  }
  if (!(hoursPerWeek >= 0)) return { error: "hours_per_week must be a non-negative number" };
  const rate = plan.rates_eur_per_kwh[window];
  const kwhPerWeek = appliance.kwh_per_hour * hoursPerWeek;
  const eurPerWeek = kwhPerWeek * rate;
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    appliance: appliance.label,
    window,
    rate_eur_per_kwh: rate,
    kwh_per_week: round(kwhPerWeek),
    eur_per_week: round(eurPerWeek),
    eur_per_month: round((eurPerWeek * 52) / 12),
  };
}
