import { createTool } from "@voltagent/core";
import { z } from "zod";
import { ReservationBook } from "./book.ts";

// The three tools the assistant can call, all backed by one ReservationBook.
export function createReservationTools(book: ReservationBook) {
  const checkAvailability = createTool({
    name: "check_availability",
    description: "List open dinner times at a restaurant on a date for a party size.",
    parameters: z.object({
      restaurant: z.string().describe("Restaurant name, e.g. 'Fennel & Flame'"),
      date: z.string().describe("ISO date, YYYY-MM-DD"),
      party_size: z.number().int().describe("Number of guests"),
    }),
    execute: async ({ restaurant, date, party_size }) => {
      const r = book.findRestaurant(restaurant);
      if (!r) return { error: `Unknown restaurant '${restaurant}'.` };
      return { restaurant: r.name, date, party_size, open_times: book.availability(r.id, date, party_size).map((s) => s.time) };
    },
  });

  const bookTable = createTool({
    name: "book_table",
    description: "Book a table. Only call after the guest confirmed a restaurant, date, time and party size.",
    parameters: z.object({
      restaurant: z.string(),
      date: z.string().describe("ISO date, YYYY-MM-DD"),
      time: z.string().describe("24h time, e.g. 19:30"),
      party_size: z.number().int(),
      guest_name: z.string(),
    }),
    execute: async ({ restaurant, date, time, party_size, guest_name }) => {
      const r = book.findRestaurant(restaurant);
      if (!r) return { error: `Unknown restaurant '${restaurant}'.` };
      const result = book.book(r.id, date, time, party_size, guest_name);
      if (typeof result === "string") return { error: result };
      return { confirmation_id: result.id, restaurant: r.name, date, time, party_size, guest_name };
    },
  });

  const cancelReservation = createTool({
    name: "cancel_reservation",
    description: "Cancel a reservation by its confirmation id (e.g. SM-4201) and free the table.",
    parameters: z.object({ confirmation_id: z.string() }),
    execute: async ({ confirmation_id }) => {
      const gone = book.cancel(confirmation_id);
      return gone ? { cancelled: gone.id, restaurant_id: gone.restaurantId, date: gone.date, time: gone.time } : { error: `No reservation ${confirmation_id}.` };
    },
  });

  return [checkAvailability, bookTable, cancelReservation];
}
