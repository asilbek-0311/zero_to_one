import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "@/db/client";
import type { AuthContext } from "./permissions";
import { sessionCookieOptions, type SessionCookieContext } from "./session-cookie";
import { createSessionRecord, deleteSessionByToken, findUserBySessionToken } from "./session-store";
import type { User } from "./types";
import { loadMemberships } from "./users";

export const SESSION_COOKIE = "jb_session";

/**
 * Cookie wrappers around ./session-store. `createSession` and
 * `destroySession` set cookies, so call them only from Route Handlers or
 * Server Functions. `getCurrentUser` reads a cookie: with Cache Components,
 * render its callers inside <Suspense>.
 */

/** Start a session. `context: "miniapp"` sets a cookie that works inside Telegram's iframe (./session-cookie). */
export async function createSession(userId: string, context: SessionCookieContext = "web"): Promise<void> {
  const { token, expiresAt } = await createSessionRecord(db, userId);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(context, expiresAt));
}

/** The signed-in user, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const store = await cookies();
  return findUserBySessionToken(db, store.get(SESSION_COOKIE)?.value);
});

/** User plus memberships, ready for ./permissions. Null when signed out. */
export const getAuthContext = cache(async (): Promise<AuthContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  return { user, memberships: await loadMemberships(db, user.id) };
});

export async function destroySession(): Promise<void> {
  const store = await cookies();
  await deleteSessionByToken(db, store.get(SESSION_COOKIE)?.value);
  store.delete(SESSION_COOKIE);
}
