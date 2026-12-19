import { finalizeDraft, type FinalizeDraftResult } from "@/lib/bookings/finalize-draft";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { loadBookingContext, transitionBooking, type BookingContext } from "@/lib/bookings/transition";
import { InvalidPhoneError, PhoneInUseError, setVerifiedPhone } from "@/lib/auth/users";
import type { User } from "@/lib/auth/types";
import type { MessageLocale } from "@/lib/notifications/payload";
import {
  confirmBookingLink,
  findReservedBookingLink,
  reserveBookingLink,
  reservedBookingOf,
} from "../booking-link";
import { answer, editHtml, inlineRow, sendHtml, upsertSender, userLocale, type BotDeps } from "../context";
import { bookingLimitText, draftOutcomeText, draftSummaryText, statusLabel, t, type DraftView } from "../texts";
import { botCallbackData, type CallbackQuery, type IncomingMessage, type TelegramUser } from "../update";

/**
 * Web draft confirmation (SPEC-MVP 2, steps 3–5):
 *
 *   /start bk_<token>  -> reserve the link for this user
 *                      -> no verified phone? ask for the contact (reply keyboard)
 *   contact message    -> accept only the sender's own contact, save the phone,
 *                         find the reserved link again
 *   summary            -> [Confirm] bf:y:<linkId>  [Cancel] bf:n:<linkId>
 *   Confirm tap        -> confirm the link (binds it, web may now claim it)
 *                         -> finalizeDraft -> requested / confirmed / slot taken
 */

function toView(ctx: BookingContext): DraftView {
  return {
    restaurantName: ctx.restaurantName,
    branchName: ctx.branchName,
    startsAt: ctx.booking.startsAt.toISOString(),
    partySize: ctx.booking.partySize,
    guestName: ctx.booking.guestName,
    occasion: ctx.booking.occasion,
  };
}

async function sendSummary(deps: BotDeps, chatId: number, locale: MessageLocale, linkId: string, bookingId: string) {
  const ctx = await loadBookingContext(deps.db, bookingId);
  if (!ctx) return sendHtml(deps, chatId, t(locale, "linkExpired"));
  return sendHtml(
    deps,
    chatId,
    draftSummaryText(locale, toView(ctx)),
    inlineRow(
      [t(locale, "confirm"), botCallbackData.draftConfirm(linkId)],
      [t(locale, "cancel"), botCallbackData.draftCancel(linkId)],
    ),
  );
}

function askForContact(deps: BotDeps, chatId: number, locale: MessageLocale) {
  return sendHtml(deps, chatId, t(locale, "askContact"), {
    keyboard: [[{ text: t(locale, "shareContact"), request_contact: true }]],
    resize_keyboard: true,
    one_time_keyboard: true,
  });
}

export async function handleStartBooking(deps: BotDeps, message: IncomingMessage, from: TelegramUser, token: string) {
  const chatId = message.chat.id;
  const user = await upsertSender(deps, from);
  const locale = userLocale(user);
  const link = await reserveBookingLink(deps.db, { token, userId: user.id, now: deps.now() });

  if (link.kind === "invalid") return sendHtml(deps, chatId, t(locale, "linkExpired"));
  if (link.kind === "confirmed") {
    const ctx = await loadBookingContext(deps.db, link.bookingId);
    if (!ctx) return sendHtml(deps, chatId, t(locale, "linkExpired"));
    return sendHtml(deps, chatId, draftOutcomeText(locale, toView(ctx), statusLabel(locale, ctx.booking.status)));
  }
  if (!user.phone) return askForContact(deps, chatId, locale);
  return sendSummary(deps, chatId, locale, link.linkId, link.bookingId);
}

/**
 * A shared contact. SECURITY: accepted only when `contact.user_id` is the
 * sender, so nobody can attach someone else's phone (SPEC-MVP 2, step 4).
 */
export async function handleContact(deps: BotDeps, message: IncomingMessage, from: TelegramUser) {
  const chatId = message.chat.id;
  const contact = message.contact;
  const user = await upsertSender(deps, from);
  const locale = userLocale(user);
  if (!contact || contact.user_id !== from.id) return sendHtml(deps, chatId, t(locale, "contactNotOwn"));

  let saved: User;
  try {
    saved = await setVerifiedPhone(deps.db, user.id, contact.phone_number);
  } catch (error) {
    if (error instanceof PhoneInUseError) return sendHtml(deps, chatId, t(locale, "phoneInUse"), { remove_keyboard: true });
    if (error instanceof InvalidPhoneError) return sendHtml(deps, chatId, t(locale, "phoneInvalid"));
    throw error;
  }

  await sendHtml(deps, chatId, t(locale, "phoneSaved"), { remove_keyboard: true });
  const link = await findReservedBookingLink(deps.db, { userId: saved.id, now: deps.now() });
  if (link) await sendSummary(deps, chatId, locale, link.linkId, link.bookingId);
}

export function finalizeOutcome(locale: MessageLocale, result: FinalizeDraftResult): string {
  if (result.ok) return t(locale, result.status === "confirmed" ? "confirmed" : "requested");
  switch (result.reason) {
    case "slot_taken":
      return t(locale, "slotTaken");
    case "booking_limit":
      return bookingLimitText(locale);
    case "not_pending":
      return t(locale, "notPending");
    case "phone_required":
      return t(locale, "askContact");
    default:
      return t(locale, "linkExpired");
  }
}

export async function handleDraftCallback(
  deps: BotDeps,
  query: CallbackQuery,
  action: { action: "confirm" | "cancel"; linkId: string },
) {
  const user = await upsertSender(deps, query.from);
  const locale = userLocale(user);
  const now = deps.now();
  const message = query.message;
  const finish = async (text: string, ctx: BookingContext | null) => {
    await answer(deps, query.id);
    if (!message) return;
    const body = ctx ? draftOutcomeText(locale, toView(ctx), text) : text;
    await editHtml(deps, message.chat.id, message.message_id, body);
  };

  if (action.action === "cancel") {
    const bookingId = await reservedBookingOf(deps.db, { linkId: action.linkId, userId: user.id });
    if (!bookingId) return finish(t(locale, "linkExpired"), null);
    try {
      // A draft has no guest yet, and bookings_guest_check forbids a
      // guest-less `cancelled` row: release the hold as `expired` instead.
      await transitionBooking(deps.db, {
        bookingId,
        to: "expired",
        actor: { type: "guest", userId: user.id },
        reason: "draft_cancelled_in_telegram",
        now,
      });
    } catch (error) {
      if (!(error instanceof InvalidTransitionError)) throw error;
    }
    return finish(t(locale, "draftCancelled"), await loadBookingContext(deps.db, bookingId));
  }

  if (!user.phone) {
    await answer(deps, query.id);
    return askForContact(deps, query.from.id, locale);
  }
  const bookingId = await confirmBookingLink(deps.db, { linkId: action.linkId, userId: user.id, now });
  if (!bookingId) return finish(t(locale, "linkExpired"), null);

  const result = await finalizeDraft(deps.db, { bookingId, userId: user.id, now });
  const ctx = result.ok ? await loadBookingContext(deps.db, result.booking.id) : await loadBookingContext(deps.db, bookingId);
  return finish(finalizeOutcome(locale, result), ctx);
}
