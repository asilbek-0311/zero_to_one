import { and, eq, inArray, isNull, lt, or } from "drizzle-orm";
import { bookings } from "@/db/schema/bookings";
import { sessions, telegramLinkTokens } from "@/db/schema/identity";
import { notifications, rateLimits } from "@/db/schema/ops";
import { staffInvites } from "@/db/schema/restaurants";
import type { Database } from "./types";

const DAY_MS = 86_400_000;
/** Keep spent link tokens briefly for debugging, then drop them. */
export const LINK_TOKEN_RETENTION_MS = 1 * DAY_MS;
/** Expired drafts carry no guest; keep a week for support questions. */
export const EXPIRED_DRAFT_RETENTION_MS = 7 * DAY_MS;
/** Sent/failed messages hold names and phones; do not keep them long. */
export const NOTIFICATION_RETENTION_MS = 30 * DAY_MS;
/** Revoked or never-used expired staff invites; accepted ones are kept as an audit trail. */
export const STAFF_INVITE_RETENTION_MS = 30 * DAY_MS;

export interface CleanupResult {
  sessions: number;
  linkTokens: number;
  rateLimits: number;
  expiredDrafts: number;
  notifications: number;
  staffInvites: number;
}

const ago = (now: Date, ms: number) => new Date(now.getTime() - ms);

/** Daily housekeeping (04:00 Tashkent). Each delete is independent and idempotent. */
export async function cleanupExpired(db: Database, now: Date): Promise<CleanupResult> {
  const deletedSessions = await db
    .delete(sessions)
    .where(lt(sessions.expiresAt, now))
    .returning({ id: sessions.id });

  const deletedTokens = await db
    .delete(telegramLinkTokens)
    .where(lt(telegramLinkTokens.expiresAt, ago(now, LINK_TOKEN_RETENTION_MS)))
    .returning({ id: telegramLinkTokens.id });

  const deletedLimits = await db
    .delete(rateLimits)
    .where(lt(rateLimits.windowEndsAt, now))
    .returning({ key: rateLimits.key });

  // SPEC-MVP 2 step 9: a cron job deletes expired drafts.
  const deletedDrafts = await db
    .delete(bookings)
    .where(and(eq(bookings.status, "expired"), lt(bookings.updatedAt, ago(now, EXPIRED_DRAFT_RETENTION_MS))))
    .returning({ id: bookings.id });

  const deletedNotifications = await db
    .delete(notifications)
    .where(
      and(
        inArray(notifications.status, ["sent", "failed"]),
        lt(notifications.updatedAt, ago(now, NOTIFICATION_RETENTION_MS)),
      ),
    )
    .returning({ id: notifications.id });

  const inviteCutoff = ago(now, STAFF_INVITE_RETENTION_MS);
  const deletedInvites = await db
    .delete(staffInvites)
    .where(
      or(
        lt(staffInvites.revokedAt, inviteCutoff),
        and(isNull(staffInvites.acceptedAt), lt(staffInvites.expiresAt, inviteCutoff)),
      ),
    )
    .returning({ id: staffInvites.id });

  return {
    sessions: deletedSessions.length,
    linkTokens: deletedTokens.length,
    rateLimits: deletedLimits.length,
    expiredDrafts: deletedDrafts.length,
    notifications: deletedNotifications.length,
    staffInvites: deletedInvites.length,
  };
}
