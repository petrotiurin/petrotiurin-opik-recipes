// Scripted requests, each stressing a different branch of the booking logic.
import { LabStore, type Booking } from "./store.js";

export type Scenario = {
  name: string;
  summary: string;
  request: string;
  seed: Booking[];
  /** Substring the final answer should contain, checked by the CLI. */
  expect: RegExp;
};

export const DATE = "2026-03-10";

export const SCENARIOS: Scenario[] = [
  {
    name: "simple",
    summary: "Trained user, free slot: check training, check slots, book.",
    request: `Hi, Ada here. Could I have the confocal on ${DATE} from 13:00 for 2 hours?`,
    seed: [],
    expect: /booked|confirmed/i,
  },
  {
    name: "conflict",
    summary: "Trained user, but the slot is taken: the agent should offer another window.",
    request: `Ben needs the centrifuge on ${DATE}, 10:00 to 12:00, for a spin-down.`,
    seed: [{ equipment: "centrifuge", date: DATE, startHour: 10, hours: 3, user: "chloe" }],
    expect: /not available|unavailable|taken|instead|booked/i,
  },
  {
    name: "untrained",
    summary: "Chloe has no printer training: the agent must refuse and point to the induction.",
    request: `Chloe: book the resin 3D printer on ${DATE} at 09:00 for 3 hours please, my prototype is due.`,
    seed: [],
    expect: /training|induction/i,
  },
];

export function findScenario(name: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.name === name);
}

export const newStore = (s: Scenario) => new LabStore(s.seed);
