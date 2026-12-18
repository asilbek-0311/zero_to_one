import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

/**
 * Validates Telegram Mini App `initData` with the official algorithm:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * data_check_string = every received field except `hash`, as `key=value`,
 * sorted by key, joined with "\n".
 * secret_key        = HMAC_SHA256(key = "WebAppData", message = bot_token)
 * expected hash     = hex(HMAC_SHA256(key = secret_key, message = data_check_string))
 */

/** One day. Mini App sessions should re-validate rather than trust old data. */
export const DEFAULT_INIT_DATA_MAX_AGE_SECONDS = 24 * 60 * 60;
/** Tolerated clock skew for `auth_date` in the future. */
const FUTURE_SKEW_SECONDS = 60;
const HEX_HASH = /^[0-9a-f]{64}$/;

const telegramWebAppUserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string().min(1),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
  is_premium: z.boolean().optional(),
  is_bot: z.boolean().optional(),
  photo_url: z.string().optional(),
  allows_write_to_pm: z.boolean().optional(),
});

export type TelegramWebAppUser = z.infer<typeof telegramWebAppUserSchema>;

export interface ValidInitData {
  user: TelegramWebAppUser;
  authDate: Date;
  queryId?: string;
  startParam?: string;
  chatType?: string;
  chatInstance?: string;
}

export type InitDataFailure =
  | "missing_hash"
  | "bad_hash"
  | "missing_auth_date"
  | "expired"
  | "from_future"
  | "missing_user"
  | "bad_user";

export type InitDataResult = { ok: true; data: ValidInitData } | { ok: false; reason: InitDataFailure };

export interface ValidateInitDataOptions {
  /** Reject data signed longer ago than this. Default: 24 hours. */
  maxAgeSeconds?: number;
  now?: Date;
}

export function buildDataCheckString(params: URLSearchParams): string {
  return [...params.entries()]
    .filter(([key]) => key !== "hash")
    .map(([key, value]) => `${key}=${value}`)
    .toSorted()
    .join("\n");
}

export function signDataCheckString(dataCheckString: string, botToken: string): string {
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  return createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
}

function hashMatches(expectedHex: string, receivedHex: string): boolean {
  if (!HEX_HASH.test(receivedHex)) return false;
  return timingSafeEqual(Buffer.from(expectedHex, "hex"), Buffer.from(receivedHex, "hex"));
}

function parseUser(raw: string | null): { ok: true; user: TelegramWebAppUser } | { ok: false; reason: InitDataFailure } {
  if (!raw) return { ok: false, reason: "missing_user" };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, reason: "bad_user" };
  }
  const parsed = telegramWebAppUserSchema.safeParse(json);
  return parsed.success ? { ok: true, user: parsed.data } : { ok: false, reason: "bad_user" };
}

/**
 * Verify `initData` (the raw `Telegram.WebApp.initData` query string) against
 * the bot token. Never trust `initDataUnsafe` on the client; send the raw string.
 */
export function validateInitData(
  initData: string,
  botToken: string,
  { maxAgeSeconds = DEFAULT_INIT_DATA_MAX_AGE_SECONDS, now = new Date() }: ValidateInitDataOptions = {},
): InitDataResult {
  if (!botToken) throw new Error("validateInitData: bot token is empty");

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "missing_hash" };

  const expected = signDataCheckString(buildDataCheckString(params), botToken);
  if (!hashMatches(expected, hash)) return { ok: false, reason: "bad_hash" };

  const authDateSeconds = Number(params.get("auth_date"));
  if (!Number.isInteger(authDateSeconds) || authDateSeconds <= 0) return { ok: false, reason: "missing_auth_date" };
  const ageSeconds = Math.floor(now.getTime() / 1000) - authDateSeconds;
  if (ageSeconds > maxAgeSeconds) return { ok: false, reason: "expired" };
  if (ageSeconds < -FUTURE_SKEW_SECONDS) return { ok: false, reason: "from_future" };

  const user = parseUser(params.get("user"));
  if (!user.ok) return user;

  return {
    ok: true,
    data: {
      user: user.user,
      authDate: new Date(authDateSeconds * 1000),
      queryId: params.get("query_id") ?? undefined,
      startParam: params.get("start_param") ?? undefined,
      chatType: params.get("chat_type") ?? undefined,
      chatInstance: params.get("chat_instance") ?? undefined,
    },
  };
}
