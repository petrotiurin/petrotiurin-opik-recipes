import { describe, expect, it } from "vitest";
import { LabStore } from "../src/store.js";
import { bookEquipment, checkAvailability, checkTraining, createTools, toRanges } from "../src/tools.js";
import { SCENARIOS, newStore } from "../src/scenarios.js";

describe("toRanges", () => {
  it("merges consecutive hours", () => {
    expect(toRanges([9, 10, 11, 14, 15])).toEqual(["09:00-12:00", "14:00-16:00"]);
    expect(toRanges([])).toEqual([]);
  });
});

describe("tools", () => {
  it("reports free windows around an existing booking", () => {
    const store = new LabStore([{ equipment: "centrifuge", date: "2026-03-10", startHour: 10, hours: 3, user: "chloe" }]);
    const res = checkAvailability(store, { equipment: "centrifuge", date: "2026-03-10" });
    expect(res).toMatchObject({ free_windows: ["09:00-10:00", "13:00-17:00"] });
  });

  it("checks training and names the missing induction", () => {
    const store = new LabStore();
    expect(checkTraining(store, { user: "Ada", equipment: "confocal" })).toMatchObject({ trained: true });
    expect(checkTraining(store, { user: "Chloe", equipment: "printer3d" })).toMatchObject({
      trained: false,
      required_training: expect.stringContaining("induction"),
    });
  });

  it("refuses untrained and double bookings, accepts valid ones", () => {
    const store = new LabStore();
    const base = { equipment: "confocal", date: "2026-03-10", start_hour: 13, hours: 2 };
    expect(bookEquipment(store, { user: "chloe", ...base })).toMatchObject({ booked: false });
    expect(bookEquipment(store, { user: "ada", ...base })).toMatchObject({ booked: true });
    expect(bookEquipment(store, { user: "ada", ...base })).toMatchObject({ booked: false });
    expect(store.bookings).toHaveLength(1);
  });

  it("runs a traced tool wrapper with tracking disabled", async () => {
    process.env.OPIK_TRACK_DISABLE = "true";
    const availability = createTools(new LabStore()).find((t) => t.name === "check_availability")!;
    const out = await availability.run({ equipment: "printer3d", date: "2026-03-10" } as never);
    expect(out.getTextContent()).toContain("09:00-17:00");
  });
});

describe("scenarios", () => {
  it("seed a fresh store per run", () => {
    const conflict = SCENARIOS.find((s) => s.name === "conflict")!;
    expect(newStore(conflict)).not.toBe(newStore(conflict));
    expect(newStore(conflict).bookings).toHaveLength(1);
  });
});
