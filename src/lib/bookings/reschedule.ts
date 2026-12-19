import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { enqueueNotification } from "@/lib/notifications/enqueue";
import { TableTakenError } from "./create";
import { BookingNotFoundError, bookingSummary, loadBookingContext } from "./transition";

type Database = NodePgDatabase<typeof schema>;
type Booking = typeof schema.bookings.$inferSelect;

/** Statuses whose start time a host may change before the guest is seated. */
export const RESCHEDULABLE_STATUSES: readonly BookingStatus[] = ["requested", "confirmed"];

export class BookingNotReschedulableError extends Error {
  constructor(readonly status: BookingStatus) {
    super(`A ${status} booking cannot change time`);
    this.name = "BookingNotReschedulableError";
  }
}

export interface RescheduleInput {
  bookingId: string;
  startsAt: Date;
  actorUserId?: string;
}

export interface RescheduledWindow {
  startsAt: Date;
  endsAt: Date;
  blockedUntil: Date;
}

/** Shift a booking's window to `newStartsAt`, preserving its visit duration and buffer. */
export function computeRescheduledWindow(
  oldStartsAt: Date,
  oldEndsAt: Date,
  oldBlockedUntil: Date,
  newStartsAt: Date,
): RescheduledWindow {
  const durationMs = Math.max(60_000, oldEndsAt.getTime() - oldStartsAt.getTime());
  const bufferMs = Math.max(0, oldBlockedUntil.getTime() - oldEndsAt.getTime());
  const endsAt = new Date(newStartsAt.getTime() + durationMs);
  const blockedUntil = new Date(endsAt.getTime() + bufferMs);
  return { startsAt: newStartsAt, endsAt, blockedUntil };
}

const EXCLUSION_VIOLATION = "23P01";

function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (typeof current === "object" && "code" in current && typeof current.code === "string") return current.code;
    current = typeof current === "object" && "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

/**
 * Change a booking's start time on its current table, keeping visit length and
 * buffer. The database exclusion constraint blocks overlaps (SPEC-MVP F7).
 * When the guest has Telegram, a `booking_rescheduled` message (with Keep /
 * Cancel) is queued in the same transaction.
 */
export async function rescheduleBooking(db: Database, input: RescheduleInput): Promise<Booking> {
  try {
    return await db.transaction(async (tx) => {
      const ctx = await loadBookingContext(tx, input.bookingId, { forUpdate: true });
      if (!ctx) throw new BookingNotFoundError(input.bookingId);
      const { booking } = ctx;
      if (!RESCHEDULABLE_STATUSES.includes(booking.status)) {
        throw new BookingNotReschedulableError(booking.status);
      }
      if (booking.startsAt.getTime() === input.startsAt.getTime()) return booking;

      const next = computeRescheduledWindow(booking.startsAt, booking.endsAt, booking.blockedUntil, input.startsAt);
      const [updated] = await tx
        .update(schema.bookings)
        .set({
          startsAt: next.startsAt,
          endsAt: next.endsAt,
          blockedUntil: next.blockedUntil,
          // Reset reminder so the automatic 2–3 h reminder fires for the new time.
          reminderSentAt: null,
        })
        .where(eq(schema.bookings.id, booking.id))
        .returning();

      await tx.insert(schema.bookingEvents).values({
        bookingId: booking.id,
        type: "time_changed",
        actorUserId: input.actorUserId,
        meta: {
          fromStartsAt: booking.startsAt.toISOString(),
          toStartsAt: next.startsAt.toISOString(),
        },
      });

      if (ctx.guestChatId) {
        await enqueueNotification(tx, {
          channel: "telegram",
          chatId: ctx.guestChatId,
          userId: ctx.guestUserId ?? undefined,
          kind: "booking_rescheduled",
          locale: ctx.guestLocale,
          data: {
            ...bookingSummary({ ...ctx, booking: updated }, ctx.guestLocale),
            previousStartsAt: booking.startsAt.toISOString(),
          },
        });
      }
      return updated;
    });
  } catch (error) {
    if (pgErrorCode(error) === EXCLUSION_VIOLATION) throw new TableTakenError();
    throw error;
  }
}
