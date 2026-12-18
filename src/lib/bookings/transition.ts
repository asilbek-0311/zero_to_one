import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { enqueueNotification } from "@/lib/notifications/enqueue";
import type { BookingSummary, MessageLocale } from "@/lib/notifications/payload";
import { assertTransition } from "./state-machine";

type Database = NodePgDatabase<typeof schema>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** The database or a transaction: enough to read context and queue messages. */
export type BookingExecutor = Pick<Database, "select" | "insert" | "update">;

export type BookingRow = typeof schema.bookings.$inferSelect;

export type TransitionActorType = "staff" | "guest" | "system";

export interface TransitionActor {
  type: TransitionActorType;
  userId?: string;
}

export interface TransitionInput {
  bookingId: string;
  to: BookingStatus;
  actor: TransitionActor;
  reason?: string;
  now?: Date;
}

export class BookingNotFoundError extends Error {
  constructor(readonly bookingId: string) {
    super(`Booking ${bookingId} not found`);
    this.name = "BookingNotFoundError";
  }
}

/**
 * Locale for messages to the staff chat. Branches have no locale column yet;
 * the pilot staff read Uzbek (Latin) by default.
 */
export const STAFF_LOCALE: MessageLocale = "uz";

/** Telegram chat for staff alerts: the branch's own chat, else the pilot-wide env chat. */
export function resolveStaffChatId(
  branchStaffChatId: number | string | null | undefined,
  envStaffChatId: string | undefined = process.env.TELEGRAM_STAFF_CHAT_ID,
): string | null {
  if (branchStaffChatId !== null && branchStaffChatId !== undefined && String(branchStaffChatId).trim() !== "") {
    return String(branchStaffChatId);
  }
  const fromEnv = envStaffChatId?.trim();
  return fromEnv ? fromEnv : null;
}

export function toMessageLocale(value: string | null | undefined): MessageLocale {
  // English copy is not shipped yet: it falls back to Russian (SPEC-MVP 5).
  return value === "ru" || value === "en" ? "ru" : "uz";
}

/** Everything needed to address and describe a booking in a message. */
export interface BookingContext {
  booking: BookingRow;
  restaurantId: string;
  restaurantName: string;
  branchName: string;
  addressUz: string | null;
  addressRu: string | null;
  branchPhone: string | null;
  branchStaffChatId: number | null;
  bookingSettings: unknown;
  tableLabel: string | null;
  guestPhone: string | null;
  guestUserId: string | null;
  /** Telegram chat of the guest (user account first, then CRM row), as text. */
  guestChatId: string | null;
  guestLocale: MessageLocale;
}

/**
 * Load a booking with its venue and guest. Pass `forUpdate` inside a
 * transaction to lock the booking row (only the booking, not the joins).
 */
export async function loadBookingContext(
  db: BookingExecutor,
  bookingId: string,
  { forUpdate = false }: { forUpdate?: boolean } = {},
): Promise<BookingContext | null> {
  const { bookings, branches, restaurants, diningTables, guests, users } = schema;
  // pg returns bigint as a string here; Telegram accepts string chat ids.
  const guestChatId = sql<string | null>`coalesce(${users.telegramId}, ${guests.telegramId})::text`;
  const query = db
    .select({
      booking: bookings,
      restaurantId: restaurants.id,
      restaurantName: restaurants.name,
      branchName: branches.name,
      addressUz: branches.addressUz,
      addressRu: branches.addressRu,
      branchPhone: branches.phone,
      branchStaffChatId: branches.staffChatId,
      bookingSettings: branches.bookingSettings,
      tableLabel: diningTables.label,
      guestPhone: guests.phone,
      guestUserId: guests.userId,
      guestChatId,
      userLocale: users.locale,
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
    .leftJoin(guests, eq(guests.id, bookings.guestId))
    .leftJoin(users, eq(users.id, guests.userId))
    .where(eq(bookings.id, bookingId))
    .limit(1);

  const [row] = forUpdate ? await query.for("update", { of: bookings }) : await query;
  if (!row) return null;
  const { userLocale, ...rest } = row;
  return { ...rest, guestLocale: toMessageLocale(userLocale) };
}

/** Venue, time and party for a notification payload. */
export function bookingSummary(ctx: BookingContext, locale: MessageLocale): BookingSummary {
  const address = (locale === "ru" ? ctx.addressRu : ctx.addressUz) ?? undefined;
  return {
    bookingId: ctx.booking.id,
    restaurantName: ctx.restaurantName,
    branchName: ctx.branchName,
    address: address || undefined,
    startsAt: ctx.booking.startsAt.toISOString(),
    partySize: ctx.booking.partySize,
    tableLabel: ctx.tableLabel ?? undefined,
  };
}

/** Timestamps a status change sets. Existing values are kept. */
export function timestampsFor(booking: BookingRow, to: BookingStatus, actor: TransitionActorType, now: Date) {
  switch (to) {
    case "seated":
      return { seatedAt: booking.seatedAt ?? now };
    case "clearing":
      return { clearedAt: booking.clearedAt ?? now };
    case "completed":
      return { clearedAt: booking.clearedAt ?? now, completedAt: now };
    case "cancelled":
      return { cancelledAt: now, cancelledBy: actor };
    default:
      return {};
  }
}

/**
 * Change a booking's status: lock the row, check the state machine, set the
 * matching timestamps, write an audit event and queue the guest or staff
 * message, all in one transaction.
 *
 * Messages: confirmed / declined / cancelled by staff or system go to the
 * guest (when they have Telegram); cancelled by the guest goes to the staff
 * chat. Drafts (`pending`) that are cancelled or expire notify nobody.
 *
 * Throws BookingNotFoundError, or InvalidTransitionError (state-machine.ts).
 */
export async function transitionBooking(db: Database, input: TransitionInput): Promise<BookingRow> {
  const now = input.now ?? new Date();
  return db.transaction(async (tx) => {
    const ctx = await loadBookingContext(tx, input.bookingId, { forUpdate: true });
    if (!ctx) throw new BookingNotFoundError(input.bookingId);
    const from = ctx.booking.status;
    assertTransition(from, input.to);

    const [updated] = await tx
      .update(schema.bookings)
      .set({
        status: input.to,
        ...timestampsFor(ctx.booking, input.to, input.actor.type, now),
        // Only drafts carry a hold expiry (bookings_pending_expiry_check).
        ...(from === "pending" ? { expiresAt: null } : {}),
      })
      .where(eq(schema.bookings.id, ctx.booking.id))
      .returning();

    await tx.insert(schema.bookingEvents).values({
      bookingId: updated.id,
      type: "status_changed",
      fromStatus: from,
      toStatus: input.to,
      actorUserId: input.actor.userId,
      meta: { actor: input.actor.type, ...(input.reason ? { reason: input.reason } : {}) },
    });

    await notifyTransition(tx, { ...ctx, booking: updated }, from, input);
    return updated;
  });
}

async function notifyTransition(tx: Tx, ctx: BookingContext, from: BookingStatus, input: TransitionInput): Promise<void> {
  if (from === "pending") return; // drafts were never announced to anyone
  const to = input.to;
  const guestMessage = (kind: "booking_confirmed" | "booking_declined" | "booking_cancelled") => {
    if (!ctx.guestChatId) return Promise.resolve();
    const data = bookingSummary(ctx, ctx.guestLocale);
    return enqueueNotification(tx, {
      channel: "telegram",
      chatId: ctx.guestChatId,
      userId: ctx.guestUserId ?? undefined,
      locale: ctx.guestLocale,
      ...(kind === "booking_cancelled"
        ? { kind, data: { ...data, audience: "guest" as const } }
        : { kind, data }),
    });
  };

  if (to === "confirmed") await guestMessage("booking_confirmed");
  else if (to === "declined") await guestMessage("booking_declined");
  else if (to === "cancelled" && input.actor.type !== "guest") await guestMessage("booking_cancelled");
  else if (to === "cancelled" && input.actor.type === "guest") {
    const chatId = resolveStaffChatId(ctx.branchStaffChatId);
    if (!chatId) return;
    await enqueueNotification(tx, {
      channel: "telegram",
      chatId,
      kind: "booking_cancelled",
      locale: STAFF_LOCALE,
      data: { ...bookingSummary(ctx, STAFF_LOCALE), audience: "staff" },
    });
  }
}
