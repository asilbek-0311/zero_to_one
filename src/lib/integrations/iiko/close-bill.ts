import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import type { ClosedBillEvent } from "./events";
import { iikoLog } from "./log";

type Database = NodePgDatabase<typeof schema>;

/** Statuses a bill can close against: the party is seated, or already clearing (a retry). */
const BILLABLE_STATUSES = ["seated", "clearing"] as const;

export interface CloseBillResult {
  /** An enabled iiko integration matched the event's organizationId. */
  integrationMatched: boolean;
  /** A booking on one of the mapped tables was found. */
  bookingId?: string;
  /** The bill total was written now (false means a retry: already recorded). */
  recorded: boolean;
  /** The booking moved seated -> clearing as a result. */
  movedToClearing: boolean;
}

const NO_MATCH: CloseBillResult = { integrationMatched: false, recorded: false, movedToClearing: false };

/**
 * Apply one closed-bill event (SPEC 11.2):
 *  1. find the branch's enabled iiko integration by organizationId;
 *  2. map the iiko table id(s) to our dining_tables via `tableMapping`;
 *  3. find the live booking (seated or clearing) on those tables;
 *  4. record the bill total once — idempotent on `billTotalUzs` so a retried
 *     webhook never double-counts — and add it to the guest's running spend;
 *  5. move a `seated` booking to `clearing` through the state machine.
 *
 * Idempotent and side-effect-safe to call again: iiko retries deliveries.
 */
export async function applyClosedBill(
  db: Database,
  event: ClosedBillEvent,
  now: Date = new Date(),
): Promise<CloseBillResult> {
  const [integration] = await db
    .select()
    .from(schema.integrations)
    .where(
      and(
        eq(schema.integrations.provider, "iiko"),
        eq(schema.integrations.enabled, true),
        eq(schema.integrations.organizationId, event.organizationId),
      ),
    )
    .limit(1);
  if (!integration) return NO_MATCH;

  const mapping = integration.tableMapping ?? {};
  const ourTableIds = [...new Set(event.tableIds.map((id) => mapping[id]).filter((id): id is string => Boolean(id)))];
  if (ourTableIds.length === 0) {
    iikoLog.info("bill_no_table_mapping", { branchId: integration.branchId, tables: event.tableIds.length });
    return { integrationMatched: true, recorded: false, movedToClearing: false };
  }

  // Newest live booking on a mapped table: the party currently at that table.
  const [booking] = await db
    .select({ id: schema.bookings.id, status: schema.bookings.status, billTotalUzs: schema.bookings.billTotalUzs })
    .from(schema.bookings)
    .where(
      and(
        eq(schema.bookings.branchId, integration.branchId),
        inArray(schema.bookings.tableId, ourTableIds),
        inArray(schema.bookings.status, [...BILLABLE_STATUSES]),
      ),
    )
    .orderBy(desc(schema.bookings.startsAt))
    .limit(1);
  if (!booking) {
    iikoLog.info("bill_no_open_booking", { branchId: integration.branchId });
    return { integrationMatched: true, recorded: false, movedToClearing: false };
  }

  // Record the money once. The UPDATE's WHERE makes it atomic: a concurrent
  // retry that already set billTotalUzs updates zero rows.
  let recorded = false;
  if (booking.billTotalUzs === null) {
    recorded = await db.transaction(async (tx) => {
      const updated = await tx
        .update(schema.bookings)
        .set({ billTotalUzs: event.totalUzs, posOrderId: event.orderId ?? null })
        .where(and(eq(schema.bookings.id, booking.id), sql`${schema.bookings.billTotalUzs} IS NULL`))
        .returning({ guestId: schema.bookings.guestId });
      if (updated.length === 0) return false; // lost the race; the winner counted it
      const guestId = updated[0].guestId;
      if (guestId) {
        await tx
          .update(schema.guests)
          .set({
            totalSpendUzs: sql`${schema.guests.totalSpendUzs} + ${event.totalUzs}`,
            visits: sql`${schema.guests.visits} + 1`,
            lastVisitAt: now,
          })
          .where(eq(schema.guests.id, guestId));
      }
      return true;
    });
  }

  // Move seated -> clearing so the host sees the table needs clearing and the
  // cron completes it after clearingMinutes. Ignore races (already moved/gone).
  let movedToClearing = false;
  if (booking.status === "seated") {
    try {
      await transitionBooking(db, {
        bookingId: booking.id,
        to: "clearing",
        actor: { type: "system" },
        reason: "iiko_bill_closed",
        now,
      });
      movedToClearing = true;
    } catch (error) {
      if (!(error instanceof InvalidTransitionError || error instanceof BookingNotFoundError)) throw error;
    }
  }

  iikoLog.info("bill_applied", {
    branchId: integration.branchId,
    bookingId: booking.id,
    recorded,
    movedToClearing,
  });
  return { integrationMatched: true, bookingId: booking.id, recorded, movedToClearing };
}
