"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { confirmDraftForUser, releaseDraftForUser, type InAppConfirmFailure } from "@/lib/bookings/confirm-in-app";
import {
  createBookingDraft,
  DRAFT_COOKIE,
  DRAFT_COOKIE_TTL_MS,
  draftStatusPath,
  parseDraftInput,
  type DraftErrorCode,
} from "@/lib/bookings/draft";
import { clientIpFrom } from "@/lib/rate-limit";
import { scheduleNotificationDispatch } from "@/lib/notifications/dispatch-now";
import { slotQuerySchema } from "@/lib/restaurants/params";
import { getBranchBySlug, showDemo } from "@/lib/restaurants/queries";
import { loadBranchSlots } from "@/lib/restaurants/slots-loader";

export type SlotsResult = { ok: true; times: string[] } | { ok: false };

/** Free start times for a branch, date and party. Never cached. */
export async function getSlotsAction(input: unknown): Promise<SlotsResult> {
  const parsed = slotQuerySchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const { slug, date, party } = parsed.data;
  const branch = await getBranchBySlug(slug, showDemo());
  if (!branch) return { ok: false };
  const slots = await loadBranchSlots(db, branch, { date, party, now: new Date() });
  return { ok: true, times: slots.map((s) => s.time) };
}

export type DraftActionResult =
  | {
      ok: true;
      bookingId: string;
      botUrl: string;
      expiresAt: string;
      startsAt: string;
      endsAt: string;
      /** Bound to the signed-in user: the Mini App may confirm it in place. */
      bound: boolean;
    }
  | { ok: false; code: DraftErrorCode | "generic" };

/**
 * Hold a table and hand back the Telegram deep link (SPEC-MVP 2, step 3).
 * The link token also goes into an httpOnly cookie scoped to this booking's
 * status route, so only this browser can poll the result.
 */
export async function createDraftAction(input: unknown): Promise<DraftActionResult> {
  const parsed = parseDraftInput(input);
  if (!parsed) return { ok: false, code: "invalid" };

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) throw new Error("TELEGRAM_BOT_USERNAME is not set");

  const branch = await getBranchBySlug(parsed.slug, showDemo());
  if (!branch) return { ok: false, code: "slot_unavailable" };

  const ip = clientIpFrom(await headers());
  const user = await getCurrentUser();
  const result = await createBookingDraft(db, parsed, { branch, botUsername, ip, userId: user?.id });
  if (!result.ok) return { ok: false, code: result.code };

  const store = await cookies();
  store.set(DRAFT_COOKIE, result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: draftStatusPath(result.bookingId),
    expires: new Date(Date.now() + DRAFT_COOKIE_TTL_MS),
  });
  return {
    ok: true,
    bookingId: result.bookingId,
    botUrl: result.botUrl,
    expiresAt: result.expiresAt.toISOString(),
    startsAt: result.startsAt.toISOString(),
    endsAt: result.endsAt.toISOString(),
    bound: Boolean(user),
  };
}

const bookingIdSchema = z.object({ bookingId: z.uuid() });

export type InAppConfirmActionResult =
  | { ok: true; status: "requested" | "confirmed"; bookingId: string }
  | { ok: false; reason: InAppConfirmFailure | "signed_out" | "invalid" };

/**
 * Mini App: confirm the signed-in guest's own draft without the deep link
 * (SPEC-MVP 2, step 7). The phone must already be verified through the bot.
 */
export async function confirmDraftInApp(input: unknown): Promise<InAppConfirmActionResult> {
  const parsed = bookingIdSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const user = await getCurrentUser();
  if (!user) return { ok: false, reason: "signed_out" };
  const result = await confirmDraftForUser(db, { bookingId: parsed.data.bookingId, userId: user.id });
  if (result.ok) {
    scheduleNotificationDispatch();
    return { ok: true, status: result.status, bookingId: result.bookingId };
  }
  return result;
}

/** Mini App: release the signed-in guest's own draft ("Change"). */
export async function releaseDraftInApp(input: unknown): Promise<{ released: boolean }> {
  const parsed = bookingIdSchema.safeParse(input);
  if (!parsed.success) return { released: false };
  const user = await getCurrentUser();
  if (!user) return { released: false };
  return { released: await releaseDraftForUser(db, { bookingId: parsed.data.bookingId, userId: user.id }) };
}
