import { and, eq, gt, lte } from "drizzle-orm";
import { sessions, users } from "@/db/schema";
import { generateToken, hashToken, isWellFormedToken } from "./tokens";
import type { AuthDb, User } from "./types";

/**
 * Database side of sessions. No cookies here, so it runs in tests; the cookie
 * wrappers live in ./session.ts (server-only).
 */

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface NewSession {
  /** Raw token for the cookie. Never stored. */
  token: string;
  expiresAt: Date;
}

export async function createSessionRecord(db: AuthDb, userId: string, now: Date = new Date()): Promise<NewSession> {
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.insert(sessions).values({ userId, tokenHash: hashToken(token), expiresAt });
  return { token, expiresAt };
}

/** The user behind an unexpired session token, or null. */
export async function findUserBySessionToken(
  db: AuthDb,
  token: string | undefined,
  now: Date = new Date(),
): Promise<User | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now)))
    .limit(1);
  return row?.user ?? null;
}

export async function deleteSessionByToken(db: AuthDb, token: string | undefined): Promise<void> {
  if (!isWellFormedToken(token)) return;
  await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

/** Sign a user out everywhere (e.g. after a role change or lost device). */
export async function deleteUserSessions(db: AuthDb, userId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

/** For a cron job. Returns the number of rows removed. */
export async function deleteExpiredSessions(db: AuthDb, now: Date = new Date()): Promise<number> {
  const removed = await db.delete(sessions).where(lte(sessions.expiresAt, now)).returning({ id: sessions.id });
  return removed.length;
}
