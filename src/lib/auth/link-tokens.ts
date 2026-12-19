import { and, eq, gt, isNotNull, isNull, lte, or } from "drizzle-orm";
import { telegramLinkTokens } from "@/db/schema";
import { generateToken, hashToken, isWellFormedToken } from "./tokens";
import type { AuthDb } from "./types";

/**
 * One-time tokens that link a browser to a Telegram account (SPEC-MVP 2).
 *
 * 1. Web: `createLinkToken` -> open `t.me/<bot>?start=login_<token>` (or `bk_<token>`).
 * 2. Bot webhook: `/start login_<token>` -> `confirmLinkToken` with the sender's user id.
 * 3. Web polls: `consumeLinkToken` succeeds exactly once, after confirmation, before expiry.
 */

export const LINK_TOKEN_TTL_MS = 15 * 60 * 1000;

export type LinkPurpose = (typeof telegramLinkTokens.$inferSelect)["purpose"];
export type LinkTokenStatus = "pending" | "confirmed" | "consumed" | "expired" | "not_found";

export const LINK_PREFIX: Readonly<Record<LinkPurpose, string>> = {
  login: "login_",
  booking: "bk_",
  connect_group: "grp_",
};

export interface CreateLinkTokenInput {
  purpose: LinkPurpose;
  /** For `booking`: the pending booking (draft) this token confirms. */
  bookingId?: string;
  /** For `connect_group`: the branch being linked to a Telegram group. */
  branchId?: string;
  /** Override the default 15-minute TTL (e.g. 24h for group connect links). */
  ttlMs?: number;
  now?: Date;
}

export interface NewLinkToken {
  /** Raw token for the deep link and the poller. Never stored. */
  token: string;
  expiresAt: Date;
}

export interface LinkTokenClaim {
  id: string;
  purpose: LinkPurpose;
  userId: string;
  bookingId: string | null;
  branchId: string | null;
}

export async function createLinkToken(
  db: AuthDb,
  { purpose, bookingId, branchId, ttlMs = LINK_TOKEN_TTL_MS, now = new Date() }: CreateLinkTokenInput,
): Promise<NewLinkToken> {
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + ttlMs);
  await db.insert(telegramLinkTokens).values({ tokenHash: hashToken(token), purpose, bookingId, branchId, expiresAt });
  return { token, expiresAt };
}

/** Split a `/start` payload (`login_<token>`, `bk_<token>`, `grp_<token>`) into purpose and token. */
export function parseStartPayload(payload: string): { purpose: LinkPurpose; token: string } | null {
  for (const purpose of Object.keys(LINK_PREFIX) as LinkPurpose[]) {
    const prefix = LINK_PREFIX[purpose];
    if (payload.startsWith(prefix)) {
      const token = payload.slice(prefix.length);
      return isWellFormedToken(token) ? { purpose, token } : null;
    }
  }
  return null;
}

const claimColumns = {
  id: telegramLinkTokens.id,
  purpose: telegramLinkTokens.purpose,
  userId: telegramLinkTokens.userId,
  bookingId: telegramLinkTokens.bookingId,
  branchId: telegramLinkTokens.branchId,
};

function toClaim(
  row: { id: string; purpose: LinkPurpose; userId: string | null; bookingId: string | null; branchId: string | null } | undefined,
) {
  return row?.userId ? { ...row, userId: row.userId } : null;
}

/**
 * Bot side: bind the token to the Telegram user who opened the deep link.
 * Atomic. Idempotent for the same user (repeated /start); a token already
 * confirmed by someone else, consumed, or expired returns null.
 */
export async function confirmLinkToken(
  db: AuthDb,
  { token, purpose, userId, now = new Date() }: { token: string; purpose: LinkPurpose; userId: string; now?: Date },
): Promise<LinkTokenClaim | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await db
    .update(telegramLinkTokens)
    .set({ userId, confirmedAt: now })
    .where(
      and(
        eq(telegramLinkTokens.tokenHash, hashToken(token)),
        eq(telegramLinkTokens.purpose, purpose),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
        or(isNull(telegramLinkTokens.confirmedAt), eq(telegramLinkTokens.userId, userId)),
      ),
    )
    .returning(claimColumns);
  return toClaim(row);
}

/**
 * Web side: claim a confirmed token exactly once. A single
 * `UPDATE ... WHERE consumed_at IS NULL AND expires_at > now RETURNING`,
 * so two parallel polls can never both win.
 */
export async function consumeLinkToken(
  db: AuthDb,
  { token, purpose, now = new Date() }: { token: string; purpose: LinkPurpose; now?: Date },
): Promise<LinkTokenClaim | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await db
    .update(telegramLinkTokens)
    .set({ consumedAt: now })
    .where(
      and(
        eq(telegramLinkTokens.tokenHash, hashToken(token)),
        eq(telegramLinkTokens.purpose, purpose),
        isNotNull(telegramLinkTokens.confirmedAt),
        isNotNull(telegramLinkTokens.userId),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .returning(claimColumns);
  return toClaim(row);
}

/** Read-only status for the poller. */
export async function getLinkTokenStatus(
  db: AuthDb,
  { token, purpose, now = new Date() }: { token: string; purpose: LinkPurpose; now?: Date },
): Promise<LinkTokenStatus> {
  if (!isWellFormedToken(token)) return "not_found";
  const [row] = await db
    .select({
      confirmedAt: telegramLinkTokens.confirmedAt,
      consumedAt: telegramLinkTokens.consumedAt,
      expiresAt: telegramLinkTokens.expiresAt,
    })
    .from(telegramLinkTokens)
    .where(and(eq(telegramLinkTokens.tokenHash, hashToken(token)), eq(telegramLinkTokens.purpose, purpose)))
    .limit(1);
  if (!row) return "not_found";
  if (row.consumedAt) return "consumed";
  if (row.expiresAt <= now) return "expired";
  return row.confirmedAt ? "confirmed" : "pending";
}

/** For a cron job. Returns the number of rows removed. */
export async function deleteExpiredLinkTokens(db: AuthDb, now: Date = new Date()): Promise<number> {
  const removed = await db
    .delete(telegramLinkTokens)
    .where(lte(telegramLinkTokens.expiresAt, now))
    .returning({ id: telegramLinkTokens.id });
  return removed.length;
}
