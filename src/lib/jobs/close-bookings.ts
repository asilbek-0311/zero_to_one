import { and, eq, lt, or } from "drizzle-orm";
import { bookings } from "@/db/schema/bookings";
import { branches } from "@/db/schema/restaurants";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import type { Database } from "./types";

/** Whether a `clearing` booking has passed its branch's `clearingMinutes`. */
export function isClearingDue(
  clearedAt: Date | null,
  updatedAt: Date,
  clearingMinutes: number,
  now: Date,
): boolean {
  const since = clearedAt ?? updatedAt;
  return since.getTime() + clearingMinutes * 60_000 <= now.getTime();
}

/**
 * SPEC-MVP §4 / SPEC §6.4: auto-complete `clearing` bookings once their
 * branch's `clearingMinutes` have elapsed so the table is free again.
 */
export async function completeClearingBookings(db: Database, now: Date): Promise<number> {
  const rows = await db
    .select({
      id: bookings.id,
      clearedAt: bookings.clearedAt,
      updatedAt: bookings.updatedAt,
      bookingSettings: branches.bookingSettings,
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .where(eq(bookings.status, "clearing"));

  let completed = 0;
  for (const row of rows) {
    const { clearingMinutes } = resolveBookingSettings(row.bookingSettings);
    if (!isClearingDue(row.clearedAt, row.updatedAt, clearingMinutes, now)) continue;
    try {
      await transitionBooking(db, {
        bookingId: row.id,
        to: "completed",
        actor: { type: "system" },
        reason: "clearing_elapsed",
        now,
      });
      completed++;
    } catch (error) {
      if (!(error instanceof InvalidTransitionError || error instanceof BookingNotFoundError)) throw error;
    }
  }
  return completed;
}

/**
 * SPEC §6.4: at 04:00 Tashkent, close past bookings still left in `seated`
 * (past `ends_at`) or `clearing` (past `starts_at`).
 */
export async function closeStaleBookings(db: Database, now: Date): Promise<number> {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      or(
        and(eq(bookings.status, "seated"), lt(bookings.endsAt, now)),
        and(eq(bookings.status, "clearing"), lt(bookings.startsAt, now)),
      ),
    );

  let closed = 0;
  for (const row of rows) {
    try {
      await transitionBooking(db, {
        bookingId: row.id,
        to: "completed",
        actor: { type: "system" },
        reason: "end_of_day",
        now,
      });
      closed++;
    } catch (error) {
      if (!(error instanceof InvalidTransitionError || error instanceof BookingNotFoundError)) throw error;
    }
  }
  return closed;
}
