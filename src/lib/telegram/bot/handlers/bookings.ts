import { eq } from "drizzle-orm";
import { bookingEvents, bookings, users } from "@/db/schema";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { loadBookingContext, resolveOpsChatId, resolveStaffChatId, transitionBooking } from "@/lib/bookings/transition";
import { loadMemberships } from "@/lib/auth/users";
import type { AuthContext } from "@/lib/auth/permissions";
import { decideGuestCancel, decideStaffCallback } from "../authorize";
import { answer, displayName, editHtml, senderLocale, userLocale, type BotDeps } from "../context";
import { cancelTooLateText, staffAlreadyHandledText, staffOutcomeText, t, tableCleanedOutcomeText } from "../texts";
import type { CallbackQuery } from "../update";
import { escapeHtml } from "@/lib/notifications/templates";

type BookingAction = { action: "confirm" | "decline" | "keep" | "cancel" | "cleaned"; bookingId: string };

/** Existing account for the presser. Staff and guests pressing buttons are never auto-created here. */
async function findUser(deps: BotDeps, telegramId: number) {
  const [user] = await deps.db.select().from(users).where(eq(users.telegramId, telegramId)).limit(1);
  return user ?? null;
}

async function authContextFor(deps: BotDeps, telegramId: number): Promise<AuthContext | null> {
  const user = await findUser(deps, telegramId);
  if (!user) return null;
  return { user: { id: user.id, isPlatformAdmin: user.isPlatformAdmin }, memberships: await loadMemberships(deps.db, user.id) };
}

/** Staff Accept (`bk:c`) / Decline (`bk:d`) on a `booking_requested` message. */
async function handleStaff(deps: BotDeps, query: CallbackQuery, action: BookingAction) {
  const locale = senderLocale(query.from);
  const ctx = await loadBookingContext(deps.db, action.bookingId);
  if (!ctx) return answer(deps, query.id, t(locale, "notPending"), true);

  const auth = await authContextFor(deps, query.from.id);
  const decision = decideStaffCallback({
    chatId: query.message?.chat.id,
    staffChatId: resolveStaffChatId(ctx.branchStaffChatId),
    backupStaffChatId: resolveOpsChatId(),
    auth,
    branch: { id: ctx.booking.branchId, restaurantId: ctx.restaurantId },
  });
  if (!decision.allowed) return answer(deps, query.id, t(locale, "staffNotAllowed"), true);

  const to = action.action === "confirm" ? "confirmed" : "declined";
  try {
    await transitionBooking(deps.db, {
      bookingId: ctx.booking.id,
      to,
      actor: { type: "staff", userId: auth?.user.id },
      reason: `telegram_${decision.via}`,
      now: deps.now(),
    });
  } catch (error) {
    if (!(error instanceof InvalidTransitionError)) throw error;
    const text = staffAlreadyHandledText(locale, error.from);
    await answer(deps, query.id, text, true);
    if (query.message) {
      await editHtml(deps, query.message.chat.id, query.message.message_id, `${escapeHtml(query.message.text ?? "")}\n\n<b>${text}</b>`);
    }
    return;
  }

  await answer(deps, query.id, t(locale, to === "confirmed" ? "staffConfirmed" : "staffDeclined"));
  if (query.message) {
    const text = staffOutcomeText(locale, query.message.text, to, displayName(query.from));
    await editHtml(deps, query.message.chat.id, query.message.message_id, text);
  }
}

/**
 * Staff "Table cleaned" (`bk:t`): clearing -> completed. Same authorization as
 * Accept/Decline. If the auto-complete job got there first, say so.
 */
async function handleTableCleaned(deps: BotDeps, query: CallbackQuery, action: BookingAction) {
  const locale = senderLocale(query.from);
  const ctx = await loadBookingContext(deps.db, action.bookingId);
  if (!ctx) return answer(deps, query.id, t(locale, "notPending"), true);

  const auth = await authContextFor(deps, query.from.id);
  const decision = decideStaffCallback({
    chatId: query.message?.chat.id,
    staffChatId: resolveStaffChatId(ctx.branchStaffChatId),
    backupStaffChatId: resolveOpsChatId(),
    auth,
    branch: { id: ctx.booking.branchId, restaurantId: ctx.restaurantId },
  });
  if (!decision.allowed) return answer(deps, query.id, t(locale, "staffNotAllowed"), true);

  const markDone = async (label: string) => {
    if (!query.message) return;
    await editHtml(deps, query.message.chat.id, query.message.message_id, `${escapeHtml(query.message.text ?? "")}\n\n<b>${escapeHtml(label)}</b>`);
  };

  try {
    await transitionBooking(deps.db, {
      bookingId: ctx.booking.id,
      to: "completed",
      actor: { type: "staff", userId: auth?.user.id },
      reason: `telegram_table_cleaned_${decision.via}`,
      now: deps.now(),
    });
  } catch (error) {
    if (!(error instanceof InvalidTransitionError)) throw error;
    if (error.from === "completed") {
      const text = t(locale, "tableAlreadyDone");
      await answer(deps, query.id, text);
      return markDone(text);
    }
    // Not in clearing at all (e.g. the host moved the booking elsewhere): leave the message alone.
    return answer(deps, query.id, t(locale, "tableNotCleaning"), true);
  }

  await answer(deps, query.id, t(locale, "tableCleanedDone"));
  if (query.message) {
    await editHtml(deps, query.message.chat.id, query.message.message_id, tableCleanedOutcomeText(locale, query.message.text, displayName(query.from)));
  }
}

/** Guest Keep (`bk:k`) / Cancel (`bk:x`) on a reminder. */
async function handleGuest(deps: BotDeps, query: CallbackQuery, action: BookingAction) {
  const user = await findUser(deps, query.from.id);
  const locale = user ? userLocale(user) : senderLocale(query.from);
  const ctx = await loadBookingContext(deps.db, action.bookingId);
  if (!ctx) return answer(deps, query.id, t(locale, "notPending"), true);
  const now = deps.now();

  const decision = decideGuestCancel({
    bookingUserId: ctx.guestUserId,
    userId: user?.id ?? null,
    status: ctx.booking.status,
    startsAt: ctx.booking.startsAt,
    now,
    cancelCutoffMinutes: resolveBookingSettings(ctx.bookingSettings).cancelCutoffMinutes,
  });
  if (decision === "not_yours" || !user) return answer(deps, query.id, t(locale, "notYours"), true);

  if (action.action === "keep") {
    if (ctx.booking.status === "confirmed" || ctx.booking.status === "requested") {
      await deps.db.transaction(async (tx) => {
        await tx.update(bookings).set({ guestConfirmed: true }).where(eq(bookings.id, ctx.booking.id));
        await tx.insert(bookingEvents).values({ bookingId: ctx.booking.id, type: "guest_kept", actorUserId: user.id });
      });
    }
    await answer(deps, query.id, t(locale, "keepAck"));
    if (query.message) {
      await editHtml(deps, query.message.chat.id, query.message.message_id, `${escapeHtml(query.message.text ?? "")}\n\n<b>${t(locale, "keepAck")}</b>`);
    }
    return;
  }

  if (decision === "too_late") return answer(deps, query.id, cancelTooLateText(locale, ctx.branchPhone), true);
  if (decision === "not_cancellable") return answer(deps, query.id, t(locale, "cannotCancel"), true);

  try {
    await transitionBooking(deps.db, {
      bookingId: ctx.booking.id,
      to: "cancelled",
      actor: { type: "guest", userId: user.id },
      reason: "guest_cancelled_in_telegram",
      now,
    });
  } catch (error) {
    if (!(error instanceof InvalidTransitionError)) throw error;
    return answer(deps, query.id, t(locale, "cannotCancel"), true);
  }
  await answer(deps, query.id, t(locale, "cancelDone"));
  if (query.message) {
    await editHtml(deps, query.message.chat.id, query.message.message_id, `${escapeHtml(query.message.text ?? "")}\n\n<b>${t(locale, "cancelDone")}</b>`);
  }
}

export function handleBookingCallback(deps: BotDeps, query: CallbackQuery, action: BookingAction) {
  if (action.action === "cleaned") return handleTableCleaned(deps, query, action);
  return action.action === "confirm" || action.action === "decline"
    ? handleStaff(deps, query, action)
    : handleGuest(deps, query, action);
}
