import { and, eq, gt, isNull } from "drizzle-orm";
import { telegramLinkTokens } from "@/db/schema";
import { createLinkToken, LINK_PREFIX } from "@/lib/auth/link-tokens";
import { hashToken, isWellFormedToken } from "@/lib/auth/tokens";
import type { AuthDb } from "@/lib/auth/types";

/** Group-connect links stay valid for 24h so an operator can share them with a restaurant owner. */
export const GROUP_CONNECT_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Deep link that prompts Telegram to pick a group, adds the bot to it, and
 * posts `/start@<bot> grp_<token>` automatically.
 */
export function groupConnectDeepLink(botUsername: string, token: string): string {
  const clean = botUsername.trim().replace(/^@/, "");
  return `https://t.me/${clean}?startgroup=${LINK_PREFIX.connect_group}${token}`;
}

export async function createGroupConnectLink(
  db: AuthDb,
  { branchId, botUsername, now = new Date() }: { branchId: string; botUsername: string; now?: Date },
): Promise<{ url: string; token: string; expiresAt: Date }> {
  const { token, expiresAt } = await createLinkToken(db, {
    purpose: "connect_group",
    branchId,
    ttlMs: GROUP_CONNECT_TTL_MS,
    now,
  });
  return { url: groupConnectDeepLink(botUsername, token), token, expiresAt };
}

export interface PendingGroupConnectToken {
  id: string;
  branchId: string;
}

/** Read-only lookup for an unconsumed, unexpired `connect_group` token. */
export async function lookupGroupConnectToken(
  db: AuthDb,
  token: string,
  now: Date = new Date(),
): Promise<PendingGroupConnectToken | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await db
    .select({ id: telegramLinkTokens.id, branchId: telegramLinkTokens.branchId })
    .from(telegramLinkTokens)
    .where(
      and(
        eq(telegramLinkTokens.tokenHash, hashToken(token)),
        eq(telegramLinkTokens.purpose, "connect_group"),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .limit(1);
  if (!row?.branchId) return null;
  return { id: row.id, branchId: row.branchId };
}

/** Atomically consume a `connect_group` token once authorization has passed. */
export async function consumeGroupConnectToken(
  db: AuthDb,
  { id, userId, now = new Date() }: { id: string; userId: string; now?: Date },
): Promise<boolean> {
  const updated = await db
    .update(telegramLinkTokens)
    .set({ userId, confirmedAt: now, consumedAt: now })
    .where(
      and(
        eq(telegramLinkTokens.id, id),
        eq(telegramLinkTokens.purpose, "connect_group"),
        isNull(telegramLinkTokens.consumedAt),
        gt(telegramLinkTokens.expiresAt, now),
      ),
    )
    .returning({ id: telegramLinkTokens.id });
  return updated.length > 0;
}
