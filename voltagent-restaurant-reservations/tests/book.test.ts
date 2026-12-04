import { describe, expect, it } from "vitest";
import { ReservationBook } from "../src/book.ts";

describe("ReservationBook", () => {
  it("lists open times and hides full slots", () => {
    const book = new ReservationBook();
    expect(book.availability("fennel-flame", "2026-12-12", 4)).toHaveLength(4);
    expect(book.availability("oyster-bar", "2026-12-12", 3).map((s) => s.time)).toEqual(["17:30"]);
    expect(book.availability("fennel-flame", "2026-12-12", 9)).toEqual([]);
  });

  it("books, refuses when full, and frees the table on cancel", () => {
    const book = new ReservationBook();
    const first = book.book("kiln-noodles", "2026-12-13", "19:30", 2, "Priya");
    const second = book.book("kiln-noodles", "2026-12-13", "19:30", 2, "Sam");
    expect(typeof first).toBe("object");
    expect(book.book("kiln-noodles", "2026-12-13", "19:30", 2, "Late")).toMatch(/No table/);
    if (typeof first === "string" || typeof second === "string") throw new Error("unreachable");
    expect(book.cancel(first.id)?.guestName).toBe("Priya");
    expect(book.cancel(first.id)).toBeUndefined();
    expect(typeof book.book("kiln-noodles", "2026-12-13", "19:30", 2, "Late")).toBe("object");
  });
});
