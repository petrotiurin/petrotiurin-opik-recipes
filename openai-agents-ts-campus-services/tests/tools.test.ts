import { describe, expect, it } from "vitest";
import { checkHolds, findRooms, getAidStatus, orderTranscript, requestPaymentPlan, requestRoomChange } from "../src/tools.js";

describe("campus tools", () => {
  it("filters rooms by budget and availability", () => {
    const rooms = findRooms(900, "single") as { id: string }[];
    expect(rooms.map((r) => r.id)).toEqual(["BIRCH-214"]); // KEST-212 is taken
    expect(findRooms(100)).toEqual({ error: "no rooms match that budget" });
  });

  it("rejects room changes to taken or unknown rooms", () => {
    expect(requestRoomChange("S1042", "KEST-212")).toHaveProperty("error");
    expect(requestRoomChange("S1042", "NOPE")).toHaveProperty("error");
    expect(requestRoomChange("S1042", "BIRCH-214")).toMatchObject({ status: "submitted" });
  });

  it("splits the balance into a payment plan within 2-6 months", () => {
    expect(requestPaymentPlan("S1042", 4)).toMatchObject({ monthlyPayment: 462.5 });
    expect(requestPaymentPlan("S1042", 12)).toHaveProperty("error");
    expect(requestPaymentPlan("S2077", 3)).toHaveProperty("error"); // nothing owed
    expect(getAidStatus("S2077")).toMatchObject({ balanceDue: 0 });
  });

  it("blocks transcripts while a hold exists", () => {
    expect(checkHolds("S1042")).toMatchObject({ holds: ["Bursar: unpaid balance"] });
    expect(orderTranscript("S1042", "Northgate")).toHaveProperty("error");
    expect(orderTranscript("S2077", "Northgate")).toMatchObject({ status: "queued" });
  });
});
