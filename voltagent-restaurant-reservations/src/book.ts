// A tiny in-memory reservation book for the fictional Saltmarsh Hospitality
// Group, so the example runs with nothing but the LLM call leaving your machine.

export type Restaurant = { id: string; name: string; cuisine: string; neighborhood: string };

export const RESTAURANTS: Restaurant[] = [
  { id: "oyster-bar", name: "Saltmarsh Oyster Bar", cuisine: "seafood", neighborhood: "Harbor Row" },
  { id: "fennel-flame", name: "Fennel & Flame", cuisine: "wood-fired Mediterranean", neighborhood: "Old Mill" },
  { id: "kiln-noodles", name: "Kiln Street Noodles", cuisine: "hand-pulled noodles", neighborhood: "Kiln Street" },
];

export type Slot = { time: string; tablesOpen: number; maxParty: number };
export type Reservation = {
  id: string;
  restaurantId: string;
  date: string;
  time: string;
  partySize: number;
  guestName: string;
};

const TIMES = ["17:30", "18:30", "19:30", "20:30"];

export class ReservationBook {
  private open = new Map<string, number>(); // "restaurant|date|time" -> free tables
  private reservations = new Map<string, Reservation>();
  private nextId = 4201;

  constructor() {
    // Seed: every slot has 2 tables, except a few deliberately full ones so
    // the demo has a "sold out" case to talk about.
    for (const r of RESTAURANTS) {
      for (const day of ["2026-12-12", "2026-12-13"]) {
        for (const t of TIMES) this.open.set(`${r.id}|${day}|${t}`, 2);
      }
    }
    for (const t of ["18:30", "19:30", "20:30"]) this.open.set(`oyster-bar|2026-12-12|${t}`, 0);
  }

  findRestaurant(nameOrId: string): Restaurant | undefined {
    const q = nameOrId.trim().toLowerCase();
    return RESTAURANTS.find((r) => r.id === q || r.name.toLowerCase().includes(q) || q.includes(r.id));
  }

  /** Open slots on a date that can seat the party. Parties over 6 need a call. */
  availability(restaurantId: string, date: string, partySize: number): Slot[] {
    if (partySize < 1 || partySize > 6) return [];
    return TIMES.map((time) => ({
      time,
      tablesOpen: this.open.get(`${restaurantId}|${date}|${time}`) ?? 0,
      maxParty: 6,
    })).filter((s) => s.tablesOpen > 0);
  }

  book(restaurantId: string, date: string, time: string, partySize: number, guestName: string): Reservation | string {
    const key = `${restaurantId}|${date}|${time}`;
    if (partySize < 1 || partySize > 6) return "Parties larger than 6 must call the restaurant.";
    if ((this.open.get(key) ?? 0) <= 0) return `No table open at ${time} on ${date}.`;
    this.open.set(key, this.open.get(key)! - 1);
    const reservation: Reservation = { id: `SM-${this.nextId++}`, restaurantId, date, time, partySize, guestName };
    this.reservations.set(reservation.id, reservation);
    return reservation;
  }

  cancel(id: string): Reservation | undefined {
    const found = this.reservations.get(id.trim().toUpperCase());
    if (!found) return undefined;
    this.reservations.delete(found.id);
    const key = `${found.restaurantId}|${found.date}|${found.time}`;
    this.open.set(key, (this.open.get(key) ?? 0) + 1);
    return found;
  }
}
