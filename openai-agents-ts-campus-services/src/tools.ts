import { tool } from "@openai/agents";
import { z } from "zod";
import { AID, ROOMS, STUDENTS } from "./data.js";

// Plain functions hold the logic so tests can call them without a model.

export function findRooms(maxRent: number, type?: "single" | "double" | "studio") {
  const matches = ROOMS.filter(
    (r) => r.available && r.rentPerMonth <= maxRent && (!type || r.type === type),
  );
  return matches.length ? matches : { error: "no rooms match that budget" };
}

export function requestRoomChange(studentId: string, roomId: string) {
  const room = ROOMS.find((r) => r.id === roomId);
  if (!room) return { error: `unknown room ${roomId}` };
  if (!room.available) return { error: `${roomId} is already taken` };
  return { status: "submitted", studentId, roomId, ticket: `HSG-${studentId.slice(1)}-${roomId.slice(-3)}` };
}

export function getAidStatus(studentId: string) {
  return AID.find((a) => a.studentId === studentId) ?? { error: `no aid file for ${studentId}` };
}

export function requestPaymentPlan(studentId: string, months: number) {
  const award = AID.find((a) => a.studentId === studentId);
  if (!award) return { error: `no aid file for ${studentId}` };
  if (award.balanceDue === 0) return { error: "no balance due, plan not needed" };
  if (months < 2 || months > 6) return { error: "plans run 2 to 6 months" };
  return {
    status: "approved",
    monthlyPayment: Math.round((award.balanceDue / months) * 100) / 100,
    months,
  };
}

export function checkHolds(studentId: string) {
  const s = STUDENTS.find((x) => x.studentId === studentId);
  return s ? { studentId, holds: s.holds } : { error: `unknown student ${studentId}` };
}

export function orderTranscript(studentId: string, recipient: string) {
  const s = STUDENTS.find((x) => x.studentId === studentId);
  if (!s) return { error: `unknown student ${studentId}` };
  if (s.holds.length) return { error: `blocked by hold: ${s.holds.join("; ")}` };
  return { status: "queued", recipient, creditsOnTranscript: s.creditsEarned };
}

const json = (v: unknown) => JSON.stringify(v);

export const findRoomsTool = tool({
  name: "find_rooms",
  description: "List available campus rooms at or under a monthly rent.",
  parameters: z.object({
    maxRent: z.number(),
    type: z.enum(["single", "double", "studio"]).nullable(),
  }),
  execute: ({ maxRent, type }) => json(findRooms(maxRent, type ?? undefined)),
});

export const requestRoomChangeTool = tool({
  name: "request_room_change",
  description: "Submit a room-change request for a student.",
  parameters: z.object({ studentId: z.string(), roomId: z.string() }),
  execute: ({ studentId, roomId }) => json(requestRoomChange(studentId, roomId)),
});

export const getAidStatusTool = tool({
  name: "get_aid_status",
  description: "Look up a student's aid packages and balance due.",
  parameters: z.object({ studentId: z.string() }),
  execute: ({ studentId }) => json(getAidStatus(studentId)),
});

export const requestPaymentPlanTool = tool({
  name: "request_payment_plan",
  description: "Split a student's balance due into monthly payments (2 to 6 months).",
  parameters: z.object({ studentId: z.string(), months: z.number() }),
  execute: ({ studentId, months }) => json(requestPaymentPlan(studentId, months)),
});

export const checkHoldsTool = tool({
  name: "check_holds",
  description: "List registration or records holds on a student's account.",
  parameters: z.object({ studentId: z.string() }),
  execute: ({ studentId }) => json(checkHolds(studentId)),
});

export const orderTranscriptTool = tool({
  name: "order_transcript",
  description: "Order an official transcript to be sent to a recipient.",
  parameters: z.object({ studentId: z.string(), recipient: z.string() }),
  execute: ({ studentId, recipient }) => json(orderTranscript(studentId, recipient)),
});
