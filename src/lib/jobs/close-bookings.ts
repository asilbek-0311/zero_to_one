import { and, asc, eq, lt, or, sql } from "drizzle-orm";
import { bookings } from "@/db/schema/bookings";
import { branches } from "@/db/schema/restaurants";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import { jobLog } from "./log";
import type { Database } from "./types";

/** Max `clearing` rows looked at per tick; the oldest go first, the rest wait for the next tick. */
export const CLEARING_BATCH_LIMIT = 200;

export interface CloseResult {
  /** Bookings moved to `completed`. */
  done: number;
  /** Rows that threw an unexpected error (logged, skipped). */
  failed: number;
}

/**
 * Run `run` for each item. Expected races (status already changed, row gone)
 * are skipped silently; any other error is logged by type and counted so one
 * bad row cannot stop the batch.
 */
export async function settleEach<T>(
  step: string,
  items: readonly T[],
  run: (item: T) => Promise<boolean>,
): Promise<CloseResult> {
  let done = 0;
  let failed = 0;
  for (const item of items) {
    try {
      if (await run(item)) done++;
    } catch (error) {
      if (error instanceof InvalidTransitionError || error instanceof BookingNotFoundError) continue;
      failed++;
      jobLog.error(step, error);
    }
  }
  return { done, failed };
}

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
export async function completeClearingBookings(db: Database, now: Date): Promise<CloseResult> {
  const rows = await db
    .select({
      id: bookings.id,
      clearedAt: bookings.clearedAt,
      updatedAt: bookings.updatedAt,
      bookingSettings: branches.bookingSettings,
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .where(eq(bookings.status, "clearing"))
    .orderBy(asc(sql`coalesce(${bookings.clearedAt}, ${bookings.updatedAt})`))
    .limit(CLEARING_BATCH_LIMIT);

  return settleEach("completeClearing", rows, async (row) => {
    const { clearingMinutes } = resolveBookingSettings(row.bookingSettings);
    if (!isClearingDue(row.clearedAt, row.updatedAt, clearingMinutes, now)) return false;
    await transitionBooking(db, {
      bookingId: row.id,
      to: "completed",
      actor: { type: "system" },
      reason: "clearing_elapsed",
      now,
    });
    return true;
  });
}

/**
 * SPEC §6.4: at 04:00 Tashkent, close past bookings still left in `seated`
 * (past `ends_at`) or `clearing` (past `starts_at`).
 */
export async function closeStaleBookings(db: Database, now: Date): Promise<CloseResult> {
  const rows = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      or(
        and(eq(bookings.status, "seated"), lt(bookings.endsAt, now)),
        and(eq(bookings.status, "clearing"), lt(bookings.startsAt, now)),
      ),
    );

  return settleEach("closeStale", rows, async (row) => {
    await transitionBooking(db, {
      bookingId: row.id,
      to: "completed",
      actor: { type: "system" },
      reason: "end_of_day",
      now,
    });
    return true;
  });
}
