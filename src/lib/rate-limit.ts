import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { rateLimits } from "@/db/schema";

/**
 * Fixed-window rate limiting on the `rate_limits` table (SPEC 13, SPEC-MVP 2).
 *
 * One row per key. A hit inside the current window increments the counter;
 * a hit after the window ended starts a new window at 1. The database does
 * this in a single atomic upsert, so parallel requests cannot both slip
 * through. `applyHit` is the same rule in plain TypeScript, for tests and
 * for reasoning about the SQL.
 */

export interface RateLimitRule {
  /** Hits allowed per window. */
  limit: number;
  windowMs: number;
}

export interface WindowState {
  count: number;
  windowEndsAt: Date;
}

export interface RateLimitResult extends WindowState {
  allowed: boolean;
  /** Seconds until the window resets (0 when allowed). */
  retryAfterSeconds: number;
}

/** Draft bookings: 5 per IP per 10 minutes. */
export const DRAFT_RATE_LIMIT: RateLimitRule = { limit: 5, windowMs: 10 * 60 * 1000 };
/**
 * Phone numbers of listed restaurants: 300 per IP per 10 minutes. Mobile
 * operators put many people behind one address, so this only stops scripts.
 */
export const LISTING_RATE_LIMIT: RateLimitRule = { limit: 300, windowMs: 10 * 60 * 1000 };
/** Counted page visits: 600 per IP per 10 minutes, for the same reason. */
export const VISIT_RATE_LIMIT: RateLimitRule = { limit: 600, windowMs: 10 * 60 * 1000 };
/** Telegram login start: 10 per IP per 10 minutes. */
export const AUTH_START_RATE_LIMIT: RateLimitRule = { limit: 10, windowMs: 10 * 60 * 1000 };
/** Mini App sign-in with initData: 30 per IP per 10 minutes (one per app launch). */
export const WEBAPP_AUTH_RATE_LIMIT: RateLimitRule = { limit: 30, windowMs: 10 * 60 * 1000 };
/** Mini App phone-status polling while the guest shares the contact: 60 per IP per minute. */
export const PHONE_STATUS_RATE_LIMIT: RateLimitRule = { limit: 60, windowMs: 60 * 1000 };
/** Telegram login status polling: 120 per IP per minute. */
export const AUTH_STATUS_RATE_LIMIT: RateLimitRule = { limit: 120, windowMs: 60 * 1000 };

/** The window after one more hit. Mirrors the SQL in `hitRateLimit`. */
export function applyHit(previous: WindowState | null, now: Date, windowMs: number): WindowState {
  if (!previous || previous.windowEndsAt <= now) {
    return { count: 1, windowEndsAt: new Date(now.getTime() + windowMs) };
  }
  return { count: previous.count + 1, windowEndsAt: previous.windowEndsAt };
}

export function evaluateWindow(state: WindowState, limit: number, now: Date): RateLimitResult {
  const allowed = state.count <= limit;
  const retryAfterSeconds = allowed ? 0 : Math.max(1, Math.ceil((state.windowEndsAt.getTime() - now.getTime()) / 1000));
  return { ...state, allowed, retryAfterSeconds };
}

/**
 * Key for a scope and client. The IP is hashed: raw addresses are personal
 * data and must not sit in the database (SPEC 13).
 */
export function rateLimitKey(scope: string, client: string): string {
  const digest = createHash("sha256").update(client, "utf8").digest("hex").slice(0, 32);
  return `${scope}:${digest}`;
}

/**
 * Best-effort client IP from proxy headers. On Vercel `x-forwarded-for` is
 * set by the platform; its first entry is the client.
 */
export function clientIpFrom(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return headers.get("x-real-ip")?.trim() || "unknown";
}

type RateLimitDb = Pick<NodePgDatabase<typeof schema>, "insert">;

/** Count one hit for `key` and say whether it is within the rule. */
export async function hitRateLimit(
  db: RateLimitDb,
  key: string,
  rule: RateLimitRule,
  now: Date = new Date(),
): Promise<RateLimitResult> {
  const newEnd = new Date(now.getTime() + rule.windowMs);
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowEndsAt: newEnd })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowEndsAt} <= ${now} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowEndsAt: sql`CASE WHEN ${rateLimits.windowEndsAt} <= ${now} THEN ${newEnd} ELSE ${rateLimits.windowEndsAt} END`,
      },
    })
    .returning({ count: rateLimits.count, windowEndsAt: rateLimits.windowEndsAt });
  return evaluateWindow(row, rule.limit, now);
}
