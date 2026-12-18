import { and, eq, lt } from "drizzle-orm";
import { bookingEvents, bookings } from "@/db/schema/bookings";
import type { Database } from "./types";

/**
 * Web drafts (`pending`) whose 15-minute hold ran out become `expired` and
 * stop blocking their table (SPEC-MVP 2, F4). Each gets an audit event.
 */
export async function expirePendingHolds(db: Database, now: Date): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = await tx
      .update(bookings)
      .set({ status: "expired" })
      .where(and(eq(bookings.status, "pending"), lt(bookings.expiresAt, now)))
      .returning({ id: bookings.id });
    if (expired.length === 0) return 0;

    await tx.insert(bookingEvents).values(
      expired.map(({ id }) => ({
        bookingId: id,
        type: "expired",
        fromStatus: "pending" as const,
        toStatus: "expired" as const,
        meta: { by: "cron" },
      })),
    );
    return expired.length;
  });
}
