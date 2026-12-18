import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { validateInitData } from "./init-data";

const BOT_TOKEN = "123456:TEST-fake-bot-token";
const NOW = new Date("2027-01-15T12:00:00Z");
const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);

const USER = { id: 4242, first_name: "Aziz", last_name: "K", username: "aziz", language_code: "uz" };

/** Independent implementation of Telegram's signing, so the test does not reuse the code under test. */
function sign(fields: Record<string, string>, token = BOT_TOKEN): string {
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

function fields(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    query_id: "AAH-test",
    user: JSON.stringify(USER),
    auth_date: String(NOW_SECONDS - 60),
    signature: "abc",
    ...overrides,
  };
}

describe("validateInitData", () => {
  it("accepts correctly signed data and parses the user", () => {
    const result = validateInitData(sign(fields({ start_param: "bk_x" })), BOT_TOKEN, { now: NOW });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.user).toMatchObject({ id: 4242, first_name: "Aziz", username: "aziz", language_code: "uz" });
    expect(result.data.authDate.getTime()).toBe((NOW_SECONDS - 60) * 1000);
    expect(result.data.queryId).toBe("AAH-test");
    expect(result.data.startParam).toBe("bk_x");
  });

  it("rejects data signed with another bot's token", () => {
    const result = validateInitData(sign(fields(), "999:other"), BOT_TOKEN, { now: NOW });
    expect(result).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects tampered fields", () => {
    const signed = new URLSearchParams(sign(fields()));
    signed.set("user", JSON.stringify({ ...USER, id: 1 }));
    expect(validateInitData(signed.toString(), BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects an added field", () => {
    const signed = new URLSearchParams(sign(fields()));
    signed.set("start_param", "injected");
    expect(validateInitData(signed.toString(), BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects a missing or malformed hash", () => {
    expect(validateInitData(new URLSearchParams(fields()).toString(), BOT_TOKEN, { now: NOW })).toEqual({
      ok: false,
      reason: "missing_hash",
    });
    const bad = new URLSearchParams({ ...fields(), hash: "zz" }).toString();
    expect(validateInitData(bad, BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "bad_hash" });
  });

  it("rejects empty input", () => {
    expect(validateInitData("", BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "missing_hash" });
  });

  it("rejects data older than maxAgeSeconds", () => {
    const old = sign(fields({ auth_date: String(NOW_SECONDS - 3601) }));
    expect(validateInitData(old, BOT_TOKEN, { now: NOW, maxAgeSeconds: 3600 })).toEqual({ ok: false, reason: "expired" });
    const fresh = sign(fields({ auth_date: String(NOW_SECONDS - 3600) }));
    expect(validateInitData(fresh, BOT_TOKEN, { now: NOW, maxAgeSeconds: 3600 }).ok).toBe(true);
  });

  it("rejects auth_date far in the future", () => {
    const future = sign(fields({ auth_date: String(NOW_SECONDS + 3600) }));
    expect(validateInitData(future, BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "from_future" });
  });

  it("rejects a missing auth_date", () => {
    const { auth_date: _omit, ...rest } = fields();
    void _omit;
    expect(validateInitData(sign(rest), BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "missing_auth_date" });
  });

  it("rejects signed data without a valid user", () => {
    const { user: _omit, ...rest } = fields();
    void _omit;
    expect(validateInitData(sign(rest), BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "missing_user" });
    expect(validateInitData(sign(fields({ user: "{not json" })), BOT_TOKEN, { now: NOW })).toEqual({
      ok: false,
      reason: "bad_user",
    });
    expect(validateInitData(sign(fields({ user: JSON.stringify({ id: "x" }) })), BOT_TOKEN, { now: NOW })).toEqual({
      ok: false,
      reason: "bad_user",
    });
  });

  it("refuses to run without a bot token", () => {
    expect(() => validateInitData(sign(fields()), "", { now: NOW })).toThrow();
  });
});
