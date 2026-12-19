import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { MAX_INIT_DATA_LENGTH, verifyWebAppLogin, webAppUserView } from "./webapp-login";

const BOT_TOKEN = "123456:TEST-fake-bot-token";
const NOW = new Date("2027-01-15T12:00:00Z");
const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);
const USER = { id: 4242, first_name: "Aziz", last_name: "K", username: "aziz", language_code: "ru" };

/** Telegram's signing, written independently of the code under test. */
function sign(fields: Record<string, string>, token = BOT_TOKEN): string {
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

const fields = (overrides: Record<string, string> = {}) => ({
  query_id: "AAH-test",
  user: JSON.stringify(USER),
  auth_date: String(NOW_SECONDS - 60),
  ...overrides,
});

describe("verifyWebAppLogin", () => {
  it("accepts signed initData and maps the Telegram user to a profile", () => {
    expect(verifyWebAppLogin(sign(fields()), BOT_TOKEN, NOW)).toEqual({
      ok: true,
      profile: { telegramId: 4242, firstName: "Aziz", lastName: "K", username: "aziz", languageCode: "ru" },
    });
  });

  it("refuses data signed with another bot's token", () => {
    expect(verifyWebAppLogin(sign(fields(), "999:other"), BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("refuses a tampered user (the hash no longer matches)", () => {
    const tampered = sign(fields()).replace("4242", "4243");
    expect(verifyWebAppLogin(tampered, BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("refuses initData older than 24 hours", () => {
    const old = sign(fields({ auth_date: String(NOW_SECONDS - 24 * 3600 - 1) }));
    expect(verifyWebAppLogin(old, BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  it("refuses missing, non-string and oversized input before hashing", () => {
    expect(verifyWebAppLogin(undefined, BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "missing_init_data" });
    expect(verifyWebAppLogin({ user: USER }, BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "missing_init_data" });
    expect(verifyWebAppLogin("", BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "missing_init_data" });
    expect(verifyWebAppLogin("a".repeat(MAX_INIT_DATA_LENGTH + 1), BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "missing_init_data" });
  });

  it("refuses a bot account", () => {
    const bot = sign(fields({ user: JSON.stringify({ ...USER, is_bot: true }) }));
    expect(verifyWebAppLogin(bot, BOT_TOKEN, NOW)).toEqual({ ok: false, reason: "bad_user" });
  });
});

describe("webAppUserView", () => {
  it("tells the client only the first name, whether a phone is on file, and the locale", () => {
    expect(webAppUserView({ phone: "+998901112233", locale: "ru" }, "Aziz")).toEqual({ firstName: "Aziz", hasPhone: true, locale: "ru" });
    expect(webAppUserView({ phone: null, locale: "uz" }, "Aziz")).toEqual({ firstName: "Aziz", hasPhone: false, locale: "uz" });
  });
});
