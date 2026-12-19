import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/db/client";
import { bookings, diningTables, guests, telegramLinkTokens } from "@/db/schema";
import { createSession, getCurrentUser } from "@/lib/auth/session";
import { hashToken, isWellFormedToken } from "@/lib/auth/tokens";
import { DRAFT_COOKIE, draftStatusPath, releaseBookingDraft } from "@/lib/bookings/draft";

const NO_STORE = { "Cache-Control": "no-store" };
const uuid = z.uuid();

/**
 * GET /api/bookings/:id/status
 * Polled by the "Confirm in Telegram" screen and live booking ticket.
 *
 * Authorised either by:
 * 1. The draft's link token in the path-scoped httpOnly cookie (web flow).
 *    When the guest explicitly taps Confirm in Telegram (`confirmed_at` set),
 *    the first poll claims the link once (`consumed_at`) and issues a web
 *    session cookie so `/me` and future bookings work without re-signing in.
 * 2. The signed-in session user who owns the booking (Mini App & returning
 *    web flow watching `requested` -> `confirmed` in real time).
 *
 * Returns only `{ status, bookingId, tableLabel }`; nothing personal.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/bookings/[id]/status">): Promise<Response> {
  const { id } = await ctx.params;
  if (!uuid.safeParse(id).success) {
    return Response.json({ status: "unknown" }, { status: 404, headers: NO_STORE });
  }

  const now = new Date();
  const token = request.cookies.get(DRAFT_COOKIE)?.value;

  if (isWellFormedToken(token)) {
    const [row] = await db
      .select({
        linkId: telegramLinkTokens.id,
        linkUserId: telegramLinkTokens.userId,
        confirmedAt: telegramLinkTokens.confirmedAt,
        consumedAt: telegramLinkTokens.consumedAt,
        bookingId: bookings.id,
        status: bookings.status,
        expiresAt: bookings.expiresAt,
        tableLabel: diningTables.label,
      })
      .from(telegramLinkTokens)
      .innerJoin(bookings, eq(bookings.id, telegramLinkTokens.bookingId))
      .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
      .where(
        and(
          eq(telegramLinkTokens.tokenHash, hashToken(token)),
          eq(telegramLinkTokens.purpose, "booking"),
        ),
      )
      .limit(1);

    if (row) {
      // The expiry cron may run late; a draft past its hold is expired for the guest.
      const status = row.status === "pending" && row.expiresAt && row.expiresAt <= now ? "expired" : row.status;

      // Auto-sign-in the browser once after the guest explicitly confirmed in Telegram.
      if (row.confirmedAt && row.linkUserId && !row.consumedAt && status !== "pending" && status !== "expired") {
        const [claimed] = await db
          .update(telegramLinkTokens)
          .set({ consumedAt: now })
          .where(
            and(
              eq(telegramLinkTokens.id, row.linkId),
              isNotNull(telegramLinkTokens.confirmedAt),
              isNull(telegramLinkTokens.consumedAt),
            ),
          )
          .returning({ userId: telegramLinkTokens.userId });
        if (claimed?.userId) {
          await createSession(claimed.userId, "web");
        }
      }

      return Response.json(
        { status, bookingId: row.bookingId, tableLabel: row.tableLabel ?? null },
        { headers: NO_STORE },
      );
    }
  }

  // Fallback for signed-in owners (Mini App iframe or returning web guests)
  // polling live confirmation updates (`requested` -> `confirmed` / `declined`).
  const user = await getCurrentUser();
  if (user) {
    const [row] = await db
      .select({
        bookingId: bookings.id,
        status: bookings.status,
        expiresAt: bookings.expiresAt,
        createdByUserId: bookings.createdByUserId,
        guestUserId: guests.userId,
        tableLabel: diningTables.label,
      })
      .from(bookings)
      .leftJoin(guests, eq(guests.id, bookings.guestId))
      .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
      .where(eq(bookings.id, id))
      .limit(1);

    if (row && (row.createdByUserId === user.id || row.guestUserId === user.id)) {
      const status = row.status === "pending" && row.expiresAt && row.expiresAt <= now ? "expired" : row.status;
      return Response.json(
        { status, bookingId: row.bookingId, tableLabel: row.tableLabel ?? null },
        { headers: NO_STORE },
      );
    }
  }

  return Response.json({ status: "unknown" }, { status: 404, headers: NO_STORE });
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
