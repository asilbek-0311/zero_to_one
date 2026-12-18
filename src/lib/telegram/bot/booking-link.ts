import { and, desc, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { telegramLinkTokens } from "@/db/schema";
import type { AuthDb } from "@/lib/auth/types";
import { hashToken, isWellFormedToken } from "@/lib/auth/tokens";

/**
 * Booking deep links (`/start bk_<token>`) across the contact step, without a
 * schema change.
 *
 * A `telegram_link_tokens` row has three states for the bot:
 *   reserved  = user_id set, confirmed_at NULL  (opened in Telegram, not yet agreed)
 *   confirmed = confirmed_at set                 (guest tapped Confirm)
 *   consumed  = consumed_at set                  (the web page claimed it)
 *
 * Only `confirmed` is visible to the web (getLinkTokenStatus / consumeLinkToken
 * require confirmed_at), so opening a link someone sent you never signs their
 * browser in as you: the explicit Confirm tap does (anti-phishing). Reserving
 * lets the bot find the draft again after the guest shares their contact,
 * when the raw token is no longer at hand. A later opener may re-reserve an
 * unconfirmed link; only the one who taps Confirm binds it.
 */

/** After the hold/token expiry, a reserved link may still be confirmed this long (finalizeDraft re-books the slot). */
export const CONFIRM_GRACE_MS = 15 * 60_000;
/** On confirmation, keep the token alive at least this long so the web page can claim it. */
export const CLAIM_WINDOW_MS = 5 * 60_000;

export type ReserveResult =
  | { kind: "reserved"; linkId: string; bookingId: string }
  /** This user already confirmed the link (repeated /start). */
  | { kind: "confirmed"; linkId: string; bookingId: string }
  | { kind: "invalid" };

export async function reserveBookingLink(
  db: AuthDb,
  { token, userId, now }: { token: string; userId: string; now: Date },
): Promise<ReserveResult> {
  if (!isWellFormedToken(token)) return { kind: "invalid" };
  const byToken = and(eq(telegramLinkTokens.tokenHash, hashToken(token)), eq(telegramLinkTokens.purpose, "booking"));
  const [reserved] = await db
    .update(telegramLinkTokens)
    .set({ userId })
    .where(
      and(
        byToken,
        isNotNull(telegramLinkTokens.bookingId),
        isNull(telegramLinkTokens.confirmedAt),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .returning({ id: telegramLinkTokens.id, bookingId: telegramLinkTokens.bookingId });
  if (reserved?.bookingId) return { kind: "reserved", linkId: reserved.id, bookingId: reserved.bookingId };

  const [mine] = await db
    .select({ id: telegramLinkTokens.id, bookingId: telegramLinkTokens.bookingId })
    .from(telegramLinkTokens)
    .where(and(byToken, eq(telegramLinkTokens.userId, userId), isNotNull(telegramLinkTokens.confirmedAt)))
    .limit(1);
  if (mine?.bookingId) return { kind: "confirmed", linkId: mine.id, bookingId: mine.bookingId };
  return { kind: "invalid" };
}

/** The user's most recently opened, still unconfirmed booking link. */
export async function findReservedBookingLink(
  db: AuthDb,
  { userId, now }: { userId: string; now: Date },
): Promise<{ linkId: string; bookingId: string } | null> {
  const [row] = await db
    .select({ id: telegramLinkTokens.id, bookingId: telegramLinkTokens.bookingId })
    .from(telegramLinkTokens)
    .where(
      and(
        eq(telegramLinkTokens.purpose, "booking"),
        eq(telegramLinkTokens.userId, userId),
        isNotNull(telegramLinkTokens.bookingId),
        isNull(telegramLinkTokens.confirmedAt),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .orderBy(desc(telegramLinkTokens.updatedAt))
    .limit(1);
  return row?.bookingId ? { linkId: row.id, bookingId: row.bookingId } : null;
}

/**
 * The guest tapped Confirm: bind the link to them. Only the user who reserved
 * it can confirm; idempotent for that user. Returns the booking id, or null.
 */
export async function confirmBookingLink(
  db: AuthDb,
  { linkId, userId, now }: { linkId: string; userId: string; now: Date },
): Promise<string | null> {
  const claimUntil = new Date(now.getTime() + CLAIM_WINDOW_MS);
  const [row] = await db
    .update(telegramLinkTokens)
    .set({
      confirmedAt: sql`coalesce(${telegramLinkTokens.confirmedAt}, ${now.toISOString()}::timestamptz)`,
      expiresAt: sql`greatest(${telegramLinkTokens.expiresAt}, ${claimUntil.toISOString()}::timestamptz)`,
    })
    .where(
      and(
        eq(telegramLinkTokens.id, linkId),
        eq(telegramLinkTokens.purpose, "booking"),
        eq(telegramLinkTokens.userId, userId),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, new Date(now.getTime() - CONFIRM_GRACE_MS)),
      ),
    )
    .returning({ bookingId: telegramLinkTokens.bookingId });
  return row?.bookingId ?? null;
}

/** A link this user reserved but has not confirmed (for Cancel). Returns the booking id. */
export async function reservedBookingOf(
  db: AuthDb,
  { linkId, userId }: { linkId: string; userId: string },
): Promise<string | null> {
  const [row] = await db
    .select({ bookingId: telegramLinkTokens.bookingId })
    .from(telegramLinkTokens)
    .where(
      and(
        eq(telegramLinkTokens.id, linkId),
        eq(telegramLinkTokens.purpose, "booking"),
        eq(telegramLinkTokens.userId, userId),
        isNull(telegramLinkTokens.confirmedAt),
        isNull(telegramLinkTokens.consumedAt),
      ),
    )
    .limit(1);
  return row?.bookingId ?? null;
}
