import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { enqueueNotification } from "@/lib/notifications/enqueue";
import { miniAppMeUrl } from "@/lib/telegram/mini-app";
import { BookingNotFoundError, bookingSummary, loadBookingContext } from "./transition";

type Database = NodePgDatabase<typeof schema>;

export class BookingNotRemindableError extends Error {
  constructor(readonly status: BookingStatus) {
    super(`Cannot send a reminder for a ${status} booking`);
    this.name = "BookingNotRemindableError";
  }
}

export class NoGuestTelegramError extends Error {
  constructor() {
    super("Guest has no Telegram chat");
    this.name = "NoGuestTelegramError";
  }
}

/** A reminder already went out recently; staff should not spam the guest. */
export class ReminderRecentlySentError extends Error {
  constructor(readonly sentAt: Date) {
    super("A reminder was sent less than 10 minutes ago");
    this.name = "ReminderRecentlySentError";
  }
}

/** The booking's start time has passed. */
export class BookingInPastError extends Error {
  constructor() {
    super("Cannot remind about a booking that has already started");
    this.name = "BookingInPastError";
  }
}

/** Minimum gap between two reminders for the same booking. */
export const REMINDER_COOLDOWN_MS = 10 * 60 * 1000;

export interface SendReminderInput {
  bookingId: string;
  actorUserId?: string;
  now?: Date;
}

/**
 * Queue a manual Telegram reminder for a confirmed booking from the staff app
 * (SPEC §6.3), updating `reminder_sent_at` and writing an audit event in one
 * transaction.
 */
export async function sendManualReminder(db: Database, input: SendReminderInput): Promise<{ notificationId: string }> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const ctx = await loadBookingContext(tx, input.bookingId, { forUpdate: true });
    if (!ctx) throw new BookingNotFoundError(input.bookingId);
    if (ctx.booking.status !== "confirmed") throw new BookingNotRemindableError(ctx.booking.status);
    if (ctx.booking.startsAt.getTime() <= now.getTime()) throw new BookingInPastError();
    const sentAt = ctx.booking.reminderSentAt;
    if (sentAt && now.getTime() - sentAt.getTime() < REMINDER_COOLDOWN_MS) throw new ReminderRecentlySentError(sentAt);
    if (!ctx.guestChatId) throw new NoGuestTelegramError();

    const ticketUrl = miniAppMeUrl(process.env.NEXT_PUBLIC_SITE_URL, ctx.guestLocale) ?? undefined;
    const { id } = await enqueueNotification(tx, {
      channel: "telegram",
      chatId: ctx.guestChatId,
      userId: ctx.guestUserId ?? undefined,
      kind: "booking_reminder",
      locale: ctx.guestLocale,
      data: { ...bookingSummary(ctx, ctx.guestLocale), ...(ticketUrl ? { ticketUrl } : {}) },
    });

    await tx.update(schema.bookings).set({ reminderSentAt: now }).where(eq(schema.bookings.id, ctx.booking.id));
    await tx.insert(schema.bookingEvents).values({
      bookingId: ctx.booking.id,
      type: "reminder_queued",
      actorUserId: input.actorUserId,
      meta: { by: "staff" },
    });
    return { notificationId: id };
  });
}
