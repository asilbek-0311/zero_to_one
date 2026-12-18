import { addDays, addMinutes } from "date-fns";
import { eq, sql } from "drizzle-orm";
import * as schema from "@/db/schema";
import { createBooking, NoTableAvailableError, TableTakenError } from "@/lib/bookings/create";
import { localDateTime, toLocalDate } from "@/lib/time";
import type { SeededBranch, SeedDb } from "./structure";

/** Clearly fake guests; the +998 90 000 00 NN range is not a real subscriber range. */
const DEMO_GUESTS = [
  { name: "Demo Dilnoza", phone: "+998900000001", tags: ["regular"] },
  { name: "Demo Aziz", phone: "+998900000002", tags: [] },
  { name: "Demo Madina", phone: "+998900000003", tags: ["vip"] },
  { name: "Demo Timur", phone: "+998900000004", tags: [] },
  { name: "Demo Sevara", phone: "+998900000005", tags: ["allergy"] },
  { name: "Demo Jasur", phone: "+998900000006", tags: [] },
] as const;

type BookingStatus = "requested" | "confirmed" | "seated" | "completed";

interface BookingPlan {
  guest: number;
  party: number;
  status: BookingStatus;
  /** Minutes from now (today) or a local HH:MM tomorrow. */
  when: { fromNowMinutes: number } | { tomorrow: string };
  occasion?: string;
  note?: string;
}

const PLANS: readonly BookingPlan[] = [
  { guest: 0, party: 2, status: "completed", when: { fromNowMinutes: -240 } },
  { guest: 1, party: 4, status: "seated", when: { fromNowMinutes: -40 } },
  { guest: 2, party: 3, status: "confirmed", when: { fromNowMinutes: 120 }, occasion: "birthday" },
  { guest: 3, party: 2, status: "requested", when: { fromNowMinutes: 180 }, note: "Demo: window table if possible" },
  { guest: 0, party: 4, status: "confirmed", when: { tomorrow: "13:00" } },
  { guest: 4, party: 6, status: "confirmed", when: { tomorrow: "19:00" }, occasion: "anniversary", note: "Demo: nut allergy" },
  { guest: 5, party: 2, status: "requested", when: { tomorrow: "20:00" } },
];

function roundToQuarter(date: Date): Date {
  const quarter = 15 * 60_000;
  return new Date(Math.round(date.getTime() / quarter) * quarter);
}

function startFor(plan: BookingPlan, now: Date): Date {
  if ("fromNowMinutes" in plan.when) return roundToQuarter(addMinutes(now, plan.when.fromNowMinutes));
  const tomorrow = toLocalDate(addDays(now, 1));
  return localDateTime(tomorrow, plan.when.tomorrow);
}

export interface BookingCounts {
  guests: number;
  bookings: number;
  skipped: number;
}

/** Create demo guests and bookings through the real booking engine. */
export async function seedBookings(db: SeedDb, branches: readonly SeededBranch[]): Promise<BookingCounts> {
  const counts: BookingCounts = { guests: 0, bookings: 0, skipped: 0 };
  const now = new Date();

  const guestIdsByRestaurant = new Map<string, string[]>();
  for (const restaurantId of new Set(branches.map((b) => b.restaurantId))) {
    const rows = await db
      .insert(schema.guests)
      .values(DEMO_GUESTS.map((g) => ({ restaurantId, name: g.name, phone: g.phone, tags: [...g.tags] })))
      .returning({ id: schema.guests.id });
    guestIdsByRestaurant.set(restaurantId, rows.map((r) => r.id));
    counts.guests += rows.length;
  }

  for (const branch of branches) {
    const guestIds = guestIdsByRestaurant.get(branch.restaurantId) ?? [];
    for (const plan of PLANS) {
      const startsAt = startFor(plan, now);
      const guestId = guestIds[plan.guest];
      // Auto-confirm branches never hold open requests.
      const resolved = plan.status === "requested" && branch.autoConfirm ? "confirmed" : plan.status;
      try {
        const booking = await createBooking(db, {
          branchId: branch.id,
          partySize: plan.party,
          startsAt,
          // `completed` is reached through `confirmed`, like the real flow.
          status: resolved === "completed" ? "confirmed" : resolved,
          source: plan.status === "requested" ? "web" : "phone",
          guestId,
          guestName: DEMO_GUESTS[plan.guest].name,
          occasion: plan.occasion,
          note: plan.note,
          now: resolved === "seated" ? startsAt : now,
        });
        if (resolved === "completed") await completeBooking(db, booking.id, booking.endsAt, guestId);
        counts.bookings += 1;
      } catch (error) {
        if (error instanceof NoTableAvailableError || error instanceof TableTakenError) {
          counts.skipped += 1;
          continue;
        }
        throw error;
      }
    }
  }
  return counts;
}

async function completeBooking(db: SeedDb, bookingId: string, endsAt: Date, guestId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .update(schema.bookings)
      .set({ status: "completed", seatedAt: sql`${schema.bookings.startsAt}`, completedAt: endsAt, clearedAt: endsAt })
      .where(eq(schema.bookings.id, bookingId));
    await tx.insert(schema.bookingEvents).values({
      bookingId,
      type: "status_changed",
      fromStatus: "confirmed",
      toStatus: "completed",
      meta: { demo: true },
    });
    await tx
      .update(schema.guests)
      .set({ visits: sql`${schema.guests.visits} + 1`, lastVisitAt: endsAt })
      .where(eq(schema.guests.id, guestId));
  });
}
