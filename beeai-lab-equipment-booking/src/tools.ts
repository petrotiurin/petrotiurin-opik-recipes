// The three tools the ReAct agent can call. Each is a plain function of the
// LabStore, so the tests can exercise them without a model.
import { DynamicTool, JSONToolOutput } from "beeai-framework/tools/base";
import { z } from "zod";
import { EQUIPMENT_IDS, LabStore, CLOSE_HOUR, OPEN_HOUR } from "./store.js";

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Collapse [9,10,11,14] into ["09:00-12:00", "14:00-15:00"]. */
export function toRanges(hours: number[]): string[] {
  const out: string[] = [];
  let start: number | undefined;
  let prev = -1;
  for (const h of [...hours, Number.POSITIVE_INFINITY]) {
    if (start !== undefined && h !== prev + 1) out.push(`${hh(start)}-${hh(prev + 1)}`);
    if (start === undefined || h !== prev + 1) start = h;
    prev = h;
  }
  return out;
}

export function checkAvailability(store: LabStore, input: { equipment: string; date: string }) {
  const item = store.findEquipment(input.equipment);
  if (!item) return { error: `Unknown equipment "${input.equipment}". Valid ids: ${EQUIPMENT_IDS.join(", ")}.` };
  const free = store.freeHours(input.equipment, input.date);
  return {
    equipment: item.name,
    date: input.date,
    open_hours: `${hh(OPEN_HOUR)}-${hh(CLOSE_HOUR)}`,
    free_windows: toRanges(free),
  };
}

export function checkTraining(store: LabStore, input: { user: string; equipment: string }) {
  const item = store.findEquipment(input.equipment);
  if (!item) return { error: `Unknown equipment "${input.equipment}". Valid ids: ${EQUIPMENT_IDS.join(", ")}.` };
  if (!store.knowsUser(input.user)) return { error: `No lab member named "${input.user}".` };
  const trained = store.isTrained(input.user, input.equipment);
  return {
    user: input.user,
    equipment: item.name,
    trained,
    ...(trained ? {} : { required_training: item.trainingNote }),
  };
}

/** Booking enforces the rules itself, so a careless agent gets a refusal, not a silent success. */
export function bookEquipment(
  store: LabStore,
  input: { user: string; equipment: string; date: string; start_hour: number; hours: number },
) {
  const item = store.findEquipment(input.equipment);
  if (!item) return { booked: false, reason: `Unknown equipment "${input.equipment}".` };
  if (!store.isTrained(input.user, input.equipment)) {
    return { booked: false, reason: `${input.user} has not completed training: ${item.trainingNote}.` };
  }
  if (!store.isRangeFree(input.equipment, input.date, input.start_hour, input.hours)) {
    return { booked: false, reason: "Slot is taken or outside opening hours.", free_windows: toRanges(store.freeHours(input.equipment, input.date)) };
  }
  store.add({ equipment: input.equipment, date: input.date, startHour: input.start_hour, hours: input.hours, user: input.user });
  return {
    booked: true,
    confirmation: `${item.name} (${item.location}) for ${input.user} on ${input.date}, ${hh(input.start_hour)}-${hh(input.start_hour + input.hours)}`,
  };
}

// DynamicTool wrappers: the instrumentation records each call as tool.dynamic.<name>.start/success
// spans (type general) holding the arguments the model chose and the JSON returned.
export function createTools(store: LabStore) {
  const equipment = z.enum(EQUIPMENT_IDS).describe("Equipment id");
  const date = z.string().describe("Date as YYYY-MM-DD");
  return [
    new DynamicTool({
      name: "check_availability",
      description: "List the free booking windows for one piece of equipment on one date.",
      inputSchema: z.object({ equipment, date }),
      async handler(input) {
        return new JSONToolOutput(checkAvailability(store, input));
      },
    }),
    new DynamicTool({
      name: "check_training",
      description: "Check whether a lab member has completed the training required for a piece of equipment.",
      inputSchema: z.object({ user: z.string().describe("Lab member first name"), equipment }),
      async handler(input) {
        return new JSONToolOutput(checkTraining(store, input));
      },
    }),
    new DynamicTool({
      name: "book_equipment",
      description: "Book equipment for a lab member for whole hours. Only call after training and availability are confirmed.",
      inputSchema: z.object({
        user: z.string().describe("Lab member first name"),
        equipment,
        date,
        start_hour: z.number().int().describe("Start hour, 24h clock, e.g. 13"),
        hours: z.number().int().min(1).max(4).describe("Number of whole hours"),
      }),
      async handler(input) {
        return new JSONToolOutput(bookEquipment(store, input));
      },
    }),
  ];
}
