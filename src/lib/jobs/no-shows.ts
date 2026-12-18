import { and, eq, lt } from "drizzle-orm";
import { bookingEvents, bookings } from "@/db/schema/bookings";
import type { Database } from "./types";

/**
 * SPEC-MVP F6: the 04:00 job marks bookings that are still `confirmed` after
 * their visit should have ended as `no_show`. Hosts only get a suggestion
 * during service; this is the only automatic no-show.
 */
export async function markNoShows(db: Database, now: Date): Promise<number> {
  return db.transaction(async (tx) => {
    const missed = await tx
      .update(bookings)
      .set({ status: "no_show" })
      .where(and(eq(bookings.status, "confirmed"), lt(bookings.endsAt, now)))
      .returning({ id: bookings.id });
    if (missed.length === 0) return 0;

    await tx.insert(bookingEvents).values(
      missed.map(({ id }) => ({
        bookingId: id,
        type: "no_show",
        fromStatus: "confirmed" as const,
        toStatus: "no_show" as const,
        meta: { by: "cron" },
      })),
    );
    return missed.length;
  });
}
