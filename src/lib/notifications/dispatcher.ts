import { and, asc, eq, gte, inArray, lt, lte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { notifications } from "@/db/schema/ops";
import {
  CLAIM_LEASE_MS,
  classifySendError,
  MAX_ATTEMPTS,
  PermanentSendError,
  planAfterFailure,
} from "./backoff";
import { notificationPayloadSchema } from "./payload";
import { renderNotification, type RenderedMessage } from "./templates";

type Database = NodePgDatabase<typeof schema>;
type Channel = (typeof notifications.$inferSelect)["channel"];

export interface OutboundMessage extends RenderedMessage {
  channel: Channel;
  recipient: string;
}

/** Delivers one message. Throws on failure; see classifySendError. */
export interface NotificationSender {
  send(message: OutboundMessage): Promise<void>;
}

export interface DispatchResult {
  claimed: number;
  sent: number;
  retried: number;
  failed: number;
  /** Claimed but put back untouched because Telegram asked us to slow down. */
  deferred: number;
}

interface ClaimedRow {
  id: string;
  channel: Channel;
  recipient: string;
  payload: Record<string, unknown>;
  attempts: number;
}

/**
 * Claim due rows atomically. The enum has no `sending` state, so a claim
 * bumps `attempts` and pushes `next_attempt_at` out by a lease: a worker that
 * crashes mid-send leaves the row to be retried once the lease ends, and a
 * parallel worker skips locked or leased rows.
 */
async function claimDue(db: Database, now: Date, limit: number): Promise<ClaimedRow[]> {
  const due = db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.status, "queued"),
        lte(notifications.nextAttemptAt, now),
        lt(notifications.attempts, MAX_ATTEMPTS),
      ),
    )
    .orderBy(asc(notifications.nextAttemptAt))
    .limit(limit)
    .for("update", { skipLocked: true });

  return db
    .update(notifications)
    .set({
      attempts: sql`${notifications.attempts} + 1`,
      nextAttemptAt: new Date(now.getTime() + CLAIM_LEASE_MS),
    })
    .where(inArray(notifications.id, due))
    .returning({
      id: notifications.id,
      channel: notifications.channel,
      recipient: notifications.recipient,
      payload: notifications.payload,
      attempts: notifications.attempts,
    });
}

/** Rows whose last lease ran out after the final attempt (worker crashed). */
async function failAbandoned(db: Database, now: Date): Promise<number> {
  const rows = await db
    .update(notifications)
    .set({ status: "failed", error: "Gave up: no result after the final attempt" })
    .where(
      and(
        eq(notifications.status, "queued"),
        lte(notifications.nextAttemptAt, now),
        gte(notifications.attempts, MAX_ATTEMPTS),
      ),
    )
    .returning({ id: notifications.id });
  return rows.length;
}

function toMessage(row: ClaimedRow): OutboundMessage {
  const parsed = notificationPayloadSchema.safeParse(row.payload);
  if (!parsed.success) throw new PermanentSendError("Invalid notification payload");
  return { ...renderNotification(parsed.data), channel: row.channel, recipient: row.recipient };
}

/** Undo a claim without counting it as an attempt. */
async function release(db: Database, rows: readonly ClaimedRow[], at: Date): Promise<void> {
  if (rows.length === 0) return;
  await db
    .update(notifications)
    .set({ attempts: sql`${notifications.attempts} - 1`, nextAttemptAt: at })
    .where(
      inArray(
        notifications.id,
        rows.map((r) => r.id),
      ),
    );
}

/**
 * Send due notifications. Each row is sent at most once per claim; failures
 * are retried with exponential backoff and given up after MAX_ATTEMPTS.
 * On a Telegram 429 the rest of the batch is put back for after retry_after.
 */
export async function processDueNotifications(
  db: Database,
  sender: NotificationSender,
  now: Date = new Date(),
  limit = 50,
): Promise<DispatchResult> {
  const abandoned = await failAbandoned(db, now);
  const claimed = await claimDue(db, now, limit);
  const result: DispatchResult = { claimed: claimed.length, sent: 0, retried: 0, failed: abandoned, deferred: 0 };

  for (const [index, row] of claimed.entries()) {
    try {
      await sender.send(toMessage(row));
      await db
        .update(notifications)
        .set({ status: "sent", sentAt: now, error: null })
        .where(eq(notifications.id, row.id));
      result.sent++;
    } catch (error) {
      const failure = classifySendError(error);
      const plan = planAfterFailure(row.attempts, failure, now);
      await db
        .update(notifications)
        .set(
          plan.status === "failed"
            ? { status: "failed", error: plan.error }
            : { status: "queued", nextAttemptAt: plan.nextAttemptAt, error: plan.error },
        )
        .where(eq(notifications.id, row.id));
      if (plan.status === "failed") result.failed++;
      else result.retried++;

      if (failure.kind === "retry" && failure.retryAfterMs !== undefined) {
        const rest = claimed.slice(index + 1);
        await release(db, rest, new Date(now.getTime() + failure.retryAfterMs));
        result.deferred = rest.length;
        break;
      }
    }
  }
  return result;
}
