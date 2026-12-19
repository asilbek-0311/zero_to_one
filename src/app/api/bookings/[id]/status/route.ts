import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { bookings, telegramLinkTokens } from "@/db/schema";
import { hashToken, isWellFormedToken } from "@/lib/auth/tokens";
import { DRAFT_COOKIE, draftStatusPath, releaseBookingDraft } from "@/lib/bookings/draft";

const NO_STORE = { "Cache-Control": "no-store" };
const uuid = z.uuid();

/**
 * GET /api/bookings/:id/status
 * Polled by the "Confirm in Telegram" screen. Authorised only by the draft's
 * link token in an httpOnly cookie scoped to this path (set when the draft
 * was created). Returns only {status}; nothing personal.
 *
 * The token, not the URL id, decides which booking is reported: when a guest
 * confirms after the hold ran out, the bot re-books the slot and moves the
 * token to the new booking (lib/bookings/finalize-draft.ts).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/bookings/[id]/status">): Promise<Response> {
  const { id } = await ctx.params;
  const token = request.cookies.get(DRAFT_COOKIE)?.value;
  if (!uuid.safeParse(id).success || !isWellFormedToken(token)) {
    return Response.json({ status: "unknown" }, { status: 404, headers: NO_STORE });
  }

  const [row] = await db
    .select({ status: bookings.status, expiresAt: bookings.expiresAt })
    .from(telegramLinkTokens)
    .innerJoin(bookings, eq(bookings.id, telegramLinkTokens.bookingId))
    .where(
      and(
        eq(telegramLinkTokens.tokenHash, hashToken(token)),
        eq(telegramLinkTokens.purpose, "booking"),
      ),
    )
    .limit(1);
  if (!row) return Response.json({ status: "unknown" }, { status: 404, headers: NO_STORE });

  // The expiry cron may run late; a draft past its hold is expired for the guest.
  const status = row.status === "pending" && row.expiresAt && row.expiresAt <= new Date() ? "expired" : row.status;
  return Response.json({ status }, { headers: NO_STORE });
}

/**
 * DELETE /api/bookings/:id/status
 * Releases an unconfirmed draft when the guest taps "Change" on the confirm
 * screen, using the same path-scoped httpOnly cookie for authorisation.
 */
export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/bookings/[id]/status">): Promise<Response> {
  const { id } = await ctx.params;
  const token = request.cookies.get(DRAFT_COOKIE)?.value;
  if (!uuid.safeParse(id).success) {
    return Response.json({ ok: false }, { status: 404, headers: NO_STORE });
  }
  const released = await releaseBookingDraft(db, token, { bookingId: id });
  const response = NextResponse.json({ ok: true, released }, { headers: NO_STORE });
  response.cookies.set(DRAFT_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: draftStatusPath(id),
    maxAge: 0,
  });
  return response;
}
