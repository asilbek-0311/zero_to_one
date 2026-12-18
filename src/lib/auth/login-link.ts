import "server-only";
import { cookies } from "next/headers";
import { db } from "@/db/client";
import { consumeLinkToken, createLinkToken, getLinkTokenStatus, LINK_PREFIX } from "./link-tokens";
import { createSession } from "./session";
import { isWellFormedToken, safeEqual } from "./tokens";

/**
 * Web sign-in through the bot deep link (SPEC-MVP 2, step 10).
 *
 * The browser that starts the login gets the raw token in an httpOnly cookie
 * as well as in the response. Polling only succeeds when the `?t=` token
 * matches that cookie, so a token that leaks (shared link, logs, screenshot)
 * cannot be redeemed for a session from another browser.
 */
export const LOGIN_LINK_COOKIE = "jb_login_link";

const LINK_COOKIE_PATH = "/api/auth";

export type LoginPollStatus = "ok" | "pending" | "expired";

export interface StartedLoginLink {
  token: string;
  /** `https://t.me/<bot>?start=login_<token>` */
  botUrl: string;
  expiresAt: Date;
}

export function botDeepLink(botUsername: string, payload: string): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(payload)}`;
}

export async function startLoginLink(): Promise<StartedLoginLink> {
  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) throw new Error("TELEGRAM_BOT_USERNAME is not set");

  const { token, expiresAt } = await createLinkToken(db, { purpose: "login" });
  const store = await cookies();
  store.set(LOGIN_LINK_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: LINK_COOKIE_PATH,
    expires: expiresAt,
  });
  return { token, botUrl: botDeepLink(botUsername, `${LINK_PREFIX.login}${token}`), expiresAt };
}

/** Poll once. On "ok" the session cookie is set and the link cookie cleared. */
export async function pollLoginLink(token: string | null): Promise<LoginPollStatus> {
  if (!isWellFormedToken(token)) return "expired";
  const store = await cookies();
  const bound = store.get(LOGIN_LINK_COOKIE)?.value;
  if (!bound || !safeEqual(bound, token)) return "expired";

  const claim = await consumeLinkToken(db, { token, purpose: "login" });
  if (claim) {
    await createSession(claim.userId);
    store.delete({ name: LOGIN_LINK_COOKIE, path: LINK_COOKIE_PATH });
    return "ok";
  }
  const status = await getLinkTokenStatus(db, { token, purpose: "login" });
  // "confirmed" here means a parallel poll is mid-claim: keep polling.
  return status === "pending" || status === "confirmed" ? "pending" : "expired";
}
