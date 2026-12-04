import { Agent } from "@openai/agents";
import {
  checkHoldsTool,
  findRoomsTool,
  getAidStatusTool,
  orderTranscriptTool,
  requestPaymentPlanTool,
  requestRoomChangeTool,
} from "./tools.js";

export const MODEL = "gpt-4o-mini";

export const housingAgent = new Agent({
  name: "Housing Agent",
  handoffDescription: "Room searches and room-change requests.",
  instructions:
    "You are the housing specialist. Use find_rooms to search within the student's budget and " +
    "request_room_change only when they ask for a specific room. Use the student id they gave. Keep replies short.",
  model: MODEL,
  tools: [findRoomsTool, requestRoomChangeTool],
});

export const financialAidAgent = new Agent({
  name: "Financial Aid Agent",
  handoffDescription: "Aid packages, balances due and payment plans.",
  instructions:
    "You are the financial-aid specialist. Use get_aid_status for package and balance questions and " +
    "request_payment_plan only when the student asks for one. Use the student id they gave. Keep replies short.",
  model: MODEL,
  tools: [getAidStatusTool, requestPaymentPlanTool],
});

export const registrarAgent = new Agent({
  name: "Registrar Agent",
  handoffDescription: "Transcripts, enrollment holds and academic records.",
  instructions:
    "You are the registrar specialist. Use check_holds before order_transcript, and order the transcript " +
    "only if the student asks. If a hold is a billing matter, say so plainly. Keep replies short.",
  model: MODEL,
  tools: [checkHoldsTool, orderTranscriptTool],
});

export const triageAgent = new Agent({
  name: "Triage Agent",
  instructions:
    "You are the front desk of Marlowe Hill University's student-services desk. Never answer " +
    "yourself: hand off to housing, financial aid or the registrar. Billing and balance questions " +
    "go to financial aid even when a transcript or hold is mentioned in the same conversation.",
  model: MODEL,
  handoffs: [housingAgent, financialAidAgent, registrarAgent],
});
