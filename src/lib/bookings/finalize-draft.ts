import { and, eq, gt, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { enqueueNotification } from "@/lib/notifications/enqueue";
import { miniAppMeUrl } from "@/lib/telegram/mini-app";
import { createBooking, NoTableAvailableError, TableDoesNotFitError, TableTakenError } from "./create";
import { MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH } from "./limits";
import { assertTransition } from "./state-machine";
import {
  bookingSummary,
  loadBookingContext,
  resolveStaffChatIds,
  STAFF_LOCALE,
  toMessageLocale,
  type BookingContext,
  type BookingExecutor,
  type BookingRow,
} from "./transition";

type Database = NodePgDatabase<typeof schema>;
type User = typeof schema.users.$inferSelect;

export interface FinalizeDraftInput {
  bookingId: string;
  /** The verified Telegram user who confirmed the draft. */
  userId: string;
  now?: Date;
}

export { MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH };
const ACTIVE_FUTURE_STATUSES = ["requested", "confirmed", "seated"] as const;

export type FinalizeFailure =
  | "not_found"
  | "user_not_found"
  /** The user has no verified phone yet: ask for the contact first. */
  | "phone_required"
  /** The draft was already finalized by someone else, cancelled or declined. */
  | "not_pending"
  /** The hold expired and the slot could not be booked again. */
  | "slot_taken"
  /** The guest already has MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH active future bookings at this branch. */
  | "booking_limit";

export type FinalizeDraftResult =
  | {
      ok: true;
      status: "requested" | "confirmed";
      booking: BookingRow;
      /** The hold had expired and a new booking was made for the same slot. */
      recreated: boolean;
      /** The draft was already finalized by this user (repeated tap). */
      alreadyFinalized: boolean;
    }
  | { ok: false; reason: FinalizeFailure };

type Step =
  | { kind: "done"; result: FinalizeDraftResult }
  | { kind: "recreate"; booking: BookingRow; user: User };

/**
 * Turn a web draft (`pending`) into a real booking for the guest who confirmed
 * it in Telegram (SPEC-MVP 2, step 5):
 *
 * - links or creates the restaurant's CRM guest (unique on restaurant + phone),
 *   using the user's name and verified phone;
 * - status becomes `requested`, or `confirmed` when the branch auto-confirms;
 * - queues `booking_requested` (with Accept/Decline) to the staff chat, or
 *   `booking_confirmed` to the guest.
 *
 * When the hold has run out, the draft is marked `expired` and the same slot
 * is booked again (same table if still free, else any fitting table). If
 * nothing is free the result is `slot_taken`.
 */
export async function finalizeDraft(db: Database, input: FinalizeDraftInput): Promise<FinalizeDraftResult> {
  const now = input.now ?? new Date();
  const step = await db.transaction((tx) => finalizeStep(tx, input.bookingId, input.userId, now));
  if (step.kind === "done") return step.result;

  const replacement = await recreateDraft(db, step.booking, step.user, now);
  if (!replacement) return { ok: false, reason: "slot_taken" };

  const again = await db.transaction((tx) => finalizeStep(tx, replacement.id, input.userId, now));
  if (again.kind === "recreate") return { ok: false, reason: "slot_taken" }; // cannot happen: fresh hold
  return again.result.ok ? { ...again.result, recreated: true } : again.result;
}

async function finalizeStep(tx: BookingExecutor, bookingId: string, userId: string, now: Date): Promise<Step> {
  const done = (result: FinalizeDraftResult): Step => ({ kind: "done", result });
  const ctx = await loadBookingContext(tx, bookingId, { forUpdate: true });
  if (!ctx) return done({ ok: false, reason: "not_found" });

  const [user] = await tx.select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) return done({ ok: false, reason: "user_not_found" });
  if (!user.phone) return done({ ok: false, reason: "phone_required" });

  const { booking } = ctx;
  if ((booking.status === "requested" || booking.status === "confirmed") && ctx.guestUserId === user.id) {
    return done({ ok: true, status: booking.status, booking, recreated: false, alreadyFinalized: true });
  }

  if (booking.status === "pending" || booking.status === "expired") {
    const verifiedUser = { ...user, phone: user.phone };
    if (await hasReachedBookingLimit(tx, ctx, verifiedUser, now)) {
      if (booking.status === "pending") await markExpired(tx, booking.id, "booking_limit");
      return done({ ok: false, reason: "booking_limit" });
    }
    const holdExpired = booking.status === "pending" && (!booking.expiresAt || booking.expiresAt <= now);
    if (booking.status === "pending" && !holdExpired) {
      return done(await promoteDraft(tx, ctx, verifiedUser, now));
    }
    if (holdExpired) {
      await markExpired(tx, booking.id);
      return { kind: "recreate", booking, user };
    }
    return { kind: "recreate", booking, user };
  }
  return done({ ok: false, reason: "not_pending" });
}

async function hasReachedBookingLimit(
  tx: BookingExecutor,
  ctx: BookingContext,
  user: User & { phone: string },
  now: Date,
): Promise<boolean> {
  const [guest] = await tx
    .select({ id: schema.guests.id })
    .from(schema.guests)
    .where(and(eq(schema.guests.restaurantId, ctx.restaurantId), eq(schema.guests.phone, user.phone)))
    .limit(1);
  if (!guest) return false;

  const [row] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.bookings)
    .where(
      and(
        eq(schema.bookings.branchId, ctx.booking.branchId),
        eq(schema.bookings.guestId, guest.id),
        inArray(schema.bookings.status, [...ACTIVE_FUTURE_STATUSES]),
        gt(schema.bookings.startsAt, now),
      ),
    );
  return (row?.count ?? 0) >= MAX_ACTIVE_FUTURE_BOOKINGS_PER_BRANCH;
}

async function markExpired(tx: BookingExecutor, bookingId: string, reason?: string): Promise<void> {
  await tx.update(schema.bookings).set({ status: "expired", expiresAt: null }).where(eq(schema.bookings.id, bookingId));
  await tx.insert(schema.bookingEvents).values({
    bookingId,
    type: "expired",
    fromStatus: "pending",
    toStatus: "expired",
    meta: { by: "finalize", ...(reason ? { reason } : {}) },
  });
}

/** Book the expired draft's slot again as a fresh draft. Null when no table is free. */
async function recreateDraft(db: Database, old: BookingRow, user: User, now: Date): Promise<BookingRow | null> {
  if (old.startsAt <= now) return null;
  const base = {
    branchId: old.branchId,
    partySize: old.partySize,
    startsAt: old.startsAt,
    status: "pending" as const,
    source: old.source,
    cameFrom: old.cameFrom,
    guestName: old.guestName ?? undefined,
    occasion: old.occasion ?? undefined,
    note: old.note ?? undefined,
    createdByUserId: old.createdByUserId ?? user.id,
    now,
  };
  let created: BookingRow | null = null;
  if (old.tableId) {
    try {
      created = await createBooking(db, { ...base, tableId: old.tableId });
    } catch (error) {
      if (!(error instanceof TableTakenError || error instanceof TableDoesNotFitError)) throw error;
    }
  }
  if (!created) {
    try {
      created = await createBooking(db, base);
    } catch (error) {
      if (error instanceof NoTableAvailableError) return null;
      throw error;
    }
  }
  // The web page polls the link token: point it at the new booking.
  await db
    .update(schema.telegramLinkTokens)
    .set({ bookingId: created.id })
    .where(and(eq(schema.telegramLinkTokens.bookingId, old.id), eq(schema.telegramLinkTokens.purpose, "booking")));
  return created;
}

async function upsertGuest(tx: BookingExecutor, ctx: BookingContext, user: User & { phone: string }): Promise<string> {
  const { guests } = schema;
  const [guest] = await tx
    .insert(guests)
    .values({
      restaurantId: ctx.restaurantId,
      branchId: ctx.booking.branchId,
      userId: user.id,
      name: user.name,
      phone: user.phone,
      telegramId: user.telegramId,
    })
    .onConflictDoUpdate({
      target: [guests.restaurantId, guests.phone],
      targetWhere: sql`${guests.phone} IS NOT NULL`,
      // Keep the CRM name and notes the restaurant may have edited.
      set: { userId: user.id, telegramId: user.telegramId, updatedAt: new Date() },
    })
    .returning({ id: guests.id });
  return guest.id;
}

async function promoteDraft(
  tx: BookingExecutor,
  ctx: BookingContext,
  user: User & { phone: string },
  at: Date,
): Promise<FinalizeDraftResult> {
  const settings = resolveBookingSettings(ctx.bookingSettings);
  const status = settings.autoConfirm ? "confirmed" : "requested";
  assertTransition("pending", status);

  const guestId = await upsertGuest(tx, ctx, user);
  const [booking] = await tx
    .update(schema.bookings)
    .set({
      status,
      guestId,
      expiresAt: null,
      guestName: ctx.booking.guestName ?? user.name,
      createdByUserId: ctx.booking.createdByUserId ?? user.id,
    })
    .where(eq(schema.bookings.id, ctx.booking.id))
    .returning();

  await tx.insert(schema.bookingEvents).values({
    bookingId: booking.id,
    type: "finalized",
    fromStatus: "pending",
    toStatus: status,
    actorUserId: user.id,
    meta: { actor: "guest", via: "telegram", at: at.toISOString() },
  });

  const updated: BookingContext = {
    ...ctx,
    booking,
    guestPhone: user.phone,
    guestUserId: user.id,
    guestChatId: user.telegramId === null ? null : String(user.telegramId),
    guestLocale: toMessageLocale(user.locale),
  };
  await notifyFinalized(tx, updated, status);
  return { ok: true, status, booking, recreated: false, alreadyFinalized: false };
}

async function notifyFinalized(tx: BookingExecutor, ctx: BookingContext, status: "requested" | "confirmed"): Promise<void> {
  const staffChatIds = resolveStaffChatIds(ctx.branchStaffChatId);
  const branchChatId =
    ctx.branchStaffChatId !== null && ctx.branchStaffChatId !== undefined ? String(ctx.branchStaffChatId) : null;
  const { booking } = ctx;
  const baseStaffData = {
    ...bookingSummary(ctx, STAFF_LOCALE),
    guestName: booking.guestName ?? undefined,
    guestPhone: ctx.guestPhone ?? undefined,
    occasion: booking.occasion ?? undefined,
    note: booking.note ?? undefined,
  };

  const staffPayloadFor = (chatId: string) => {
    const isBackup = branchChatId !== null && chatId !== branchChatId;
    return {
      ...baseStaffData,
      branchPhone: ctx.bookingVia === "joyband" || isBackup ? ctx.branchPhone ?? undefined : undefined,
      ...(isBackup ? { isBackup: true } : {}),
    };
  };

  if (status === "confirmed") {
    if (ctx.guestChatId) {
      const ticketUrl = miniAppMeUrl(process.env.NEXT_PUBLIC_SITE_URL, ctx.guestLocale) ?? undefined;
      await enqueueNotification(tx, {
        channel: "telegram",
        chatId: ctx.guestChatId,
        userId: ctx.guestUserId ?? undefined,
        kind: "booking_confirmed",
        locale: ctx.guestLocale,
        data: { ...bookingSummary(ctx, ctx.guestLocale), ...(ticketUrl ? { ticketUrl } : {}), audience: "guest" },
      });
    }
    for (const chatId of staffChatIds) {
      await enqueueNotification(tx, {
        channel: "telegram",
        chatId,
        kind: "booking_confirmed",
        locale: STAFF_LOCALE,
        data: { ...staffPayloadFor(chatId), audience: "staff" },
      });
    }
    return;
  }
  for (const chatId of staffChatIds) {
    await enqueueNotification(tx, {
      channel: "telegram",
      chatId,
      kind: "booking_requested",
      locale: STAFF_LOCALE,
      data: staffPayloadFor(chatId),
    });
  }
}
