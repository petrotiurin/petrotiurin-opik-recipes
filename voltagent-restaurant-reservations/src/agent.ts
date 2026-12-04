import { Agent } from "@voltagent/core";
import { ReservationBook } from "./book.ts";
import { createReservationTools } from "./tools.ts";

export function createReservationAgent(book = new ReservationBook()) {
  return new Agent({
    name: "saltmarsh-reservation-assistant",
    // VoltAgent's model router resolves this to the AI SDK OpenAI provider (reads OPENAI_API_KEY).
    model: "openai/gpt-4o-mini",
    instructions:
      "You are the reservation assistant for the Saltmarsh Hospitality Group: Saltmarsh Oyster Bar, " +
      "Fennel & Flame, and Kiln Street Noodles. Today is 2026-12-04; dates are YYYY-MM-DD. Never guess availability: call check_availability first. " +
      "Call book_table only when the guest has clearly chosen a restaurant, date, time and party size and " +
      "given a name (a request that already names all of these counts as clear: check, then book in the same turn); then repeat the confirmation id. Use cancel_reservation when asked to cancel. " +
      "If a time is full, offer the open times you found. Be warm and brief: 2-3 sentences.",
    tools: createReservationTools(book),
  });
}
