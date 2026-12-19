/**
 * Attributes of the session cookie. Pure, so the choice is unit-tested.
 *
 * On the web the cookie is `SameSite=Lax`. Inside the Telegram Mini App the
 * site runs in an iframe on Telegram Web and Desktop (top-level site
 * web.telegram.org), where Lax and Strict cookies are never sent. There the
 * cookie is `SameSite=None; Secure; Partitioned` (CHIPS): it is sent inside
 * that frame and stays keyed to the embedding site, so it does not become a
 * cross-site tracking cookie. Browsers drop `SameSite=None` without `Secure`,
 * so outside production (plain http) the Mini App falls back to Lax.
 */
export type SessionCookieContext = "web" | "miniapp";

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax" | "none";
  partitioned?: true;
  path: "/";
  expires: Date;
}

export function sessionCookieOptions(
  context: SessionCookieContext,
  expires: Date,
  production: boolean = process.env.NODE_ENV === "production",
): SessionCookieOptions {
  if (context === "miniapp" && production) {
    return { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/", expires };
  }
  return { httpOnly: true, secure: production, sameSite: "lax", path: "/", expires };
}
