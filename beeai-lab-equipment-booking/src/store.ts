// The fictional Halvorsen Teaching Lab: equipment, training records and
// bookings, all in memory. Nothing but the LLM call leaves your machine.

export type Equipment = { id: string; name: string; location: string; trainingNote: string };

export const EQUIPMENT: Equipment[] = [
  { id: "confocal", name: "Lumen LSM-1 confocal microscope", location: "Room B12", trainingNote: "Imaging safety course + 1 supervised session" },
  { id: "centrifuge", name: "Spinwell C200 floor centrifuge", location: "Room B14", trainingNote: "Rotor safety induction" },
  { id: "printer3d", name: "Forge F3 resin 3D printer", location: "Maker bench M2", trainingNote: "Resin handling and ventilation induction" },
];

export const EQUIPMENT_IDS = EQUIPMENT.map((e) => e.id) as [string, ...string[]];

/** Who has completed which training. Keys are lowercase first names. */
const TRAINING: Record<string, string[]> = {
  ada: ["confocal", "centrifuge"],
  ben: ["centrifuge"],
  chloe: [],
};

export const OPEN_HOUR = 9;
export const CLOSE_HOUR = 17;

export type Booking = { equipment: string; date: string; startHour: number; hours: number; user: string };

/** Mutable lab state. Each scenario gets a fresh instance so runs never leak into each other. */
export class LabStore {
  readonly bookings: Booking[] = [];

  constructor(seed: Booking[] = []) {
    this.bookings.push(...seed);
  }

  findEquipment(id: string): Equipment | undefined {
    return EQUIPMENT.find((e) => e.id === id);
  }

  isTrained(user: string, equipment: string): boolean {
    return (TRAINING[user.toLowerCase()] ?? []).includes(equipment);
  }

  knowsUser(user: string): boolean {
    return user.toLowerCase() in TRAINING;
  }

  /** Free one-hour start times for a day, in order. */
  freeHours(equipment: string, date: string): number[] {
    const taken = new Set<number>();
    for (const b of this.bookings) {
      if (b.equipment !== equipment || b.date !== date) continue;
      for (let h = b.startHour; h < b.startHour + b.hours; h++) taken.add(h);
    }
    const free: number[] = [];
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) if (!taken.has(h)) free.push(h);
    return free;
  }

  isRangeFree(equipment: string, date: string, startHour: number, hours: number): boolean {
    if (startHour < OPEN_HOUR || startHour + hours > CLOSE_HOUR) return false;
    const free = new Set(this.freeHours(equipment, date));
    for (let h = startHour; h < startHour + hours; h++) if (!free.has(h)) return false;
    return true;
  }

  add(booking: Booking): void {
    this.bookings.push(booking);
  }
}
