import { describe, expect, it } from "vitest";
import { ReservationBook } from "../src/book.ts";
import { createReservationTools } from "../src/tools.ts";

// Calls the real tools with the Opik exporter never imported, i.e. tracing absent:
// tool logic is plain functions and needs no Opik, keys or network.
describe("reservation tools", () => {
  const tools = createReservationTools(new ReservationBook());
  const run = (name: string, args: object) =>
    (tools.find((t) => t.name === name)!.execute as (a: object) => Promise<Record<string, unknown>>)(args);

  it("check, book and cancel round trip", async () => {
    const open = await run("check_availability", { restaurant: "Fennel & Flame", date: "2026-12-12", party_size: 4 });
    expect(open.open_times).toContain("19:30");
    const booked = await run("book_table", { restaurant: "fennel", date: "2026-12-12", time: "19:30", party_size: 4, guest_name: "Ana" });
    expect(booked.confirmation_id).toBe("SM-4201");
    const gone = await run("cancel_reservation", { confirmation_id: "sm-4201" });
    expect(gone.cancelled).toBe("SM-4201");
  });

  it("reports unknown restaurants as errors the model can read", async () => {
    const res = await run("book_table", { restaurant: "Nowhere", date: "2026-12-12", time: "19:30", party_size: 2, guest_name: "X" });
    expect(res.error).toMatch(/Unknown restaurant/);
  });
});
