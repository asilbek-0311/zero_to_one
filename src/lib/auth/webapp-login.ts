import { validateInitData, type InitDataFailure } from "@/lib/telegram/init-data";
import type { AuthDb, User } from "./types";
import { upsertTelegramUser, type TelegramProfile } from "./users";

/**
 * Mini App sign-in (SPEC-MVP 2, step 7): the client posts the raw
 * `Telegram.WebApp.initData`; the server validates its signature with the bot
 * token every time and only then trusts the user inside it. `initDataUnsafe`
 * is never used, and initData is never logged.
 */

/** Telegram's initData is a few hundred bytes; anything far larger is not real. */
export const MAX_INIT_DATA_LENGTH = 4096;

export type WebAppLoginFailure = InitDataFailure | "missing_init_data";

export type VerifiedWebAppLogin = { ok: true; profile: TelegramProfile } | { ok: false; reason: WebAppLoginFailure };

export function verifyWebAppLogin(initData: unknown, botToken: string, now: Date = new Date()): VerifiedWebAppLogin {
  if (typeof initData !== "string" || initData.length === 0 || initData.length > MAX_INIT_DATA_LENGTH) {
    return { ok: false, reason: "missing_init_data" };
  }
  const result = validateInitData(initData, botToken, { now });
  if (!result.ok) return result;
  const { user } = result.data;
  if (user.is_bot) return { ok: false, reason: "bad_user" };
  return {
    ok: true,
    profile: {
      telegramId: user.id,
      firstName: user.first_name,
      lastName: user.last_name,
      username: user.username,
      languageCode: user.language_code,
    },
  };
}

export type WebAppSignIn =
  | {
      ok: true;
      user: User;
      firstName: string;
      /** The browser already holds a session for this user: keep it, do not mint a new one. */
      reuseSession: boolean;
    }
  | { ok: false; reason: WebAppLoginFailure };

export interface WebAppSignInOptions {
  /** The user behind the session cookie this request already carries, if any. */
  currentUserId?: string | null;
  now?: Date;
}

/** Validate initData and find or create the user. The caller sets the cookie. */
export async function signInWithInitData(
  db: AuthDb,
  initData: unknown,
  botToken: string,
  { currentUserId = null, now = new Date() }: WebAppSignInOptions = {},
): Promise<WebAppSignIn> {
  const verified = verifyWebAppLogin(initData, botToken, now);
  if (!verified.ok) return verified;
  const user = await upsertTelegramUser(db, verified.profile);
  return { ok: true, user, firstName: verified.profile.firstName, reuseSession: currentUserId === user.id };
}

/** What the Mini App client learns about the signed-in user. Nothing more personal. */
export interface WebAppUserView {
  firstName: string;
  hasPhone: boolean;
  locale: string;
}

export function webAppUserView(user: Pick<User, "phone" | "locale">, firstName: string): WebAppUserView {
  return { firstName, hasPhone: Boolean(user.phone), locale: user.locale };
}
