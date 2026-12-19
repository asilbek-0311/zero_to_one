import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { openTestDb } from "./test-db";
import { signInWithInitData } from "./webapp-login";

const { pool, db } = openTestDb();
const BOT_TOKEN = "123456:TEST-fake-bot-token";
const NOW = new Date("2027-01-15T12:00:00Z");

function signedInitData(user: Record<string, unknown>, authDate = Math.floor(NOW.getTime() / 1000) - 30): string {
  const fields: Record<string, string> = { auth_date: String(authDate), query_id: "AAH", user: JSON.stringify(user) };
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(BOT_TOKEN).digest();
  return new URLSearchParams({ ...fields, hash: createHmac("sha256", secret).update(dataCheckString).digest("hex") }).toString();
}

beforeEach(async () => {
  await db.execute(sql`TRUNCATE users CASCADE`);
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE users CASCADE`);
  await pool.end();
});

describe("signInWithInitData", () => {
  it("registers a new Telegram user on first open, with the locale from language_code", async () => {
    const result = await signInWithInitData(db, signedInitData({ id: 990001, first_name: "Malika", language_code: "ru" }), BOT_TOKEN, { now: NOW });
    expect(result).toMatchObject({ ok: true, firstName: "Malika", reuseSession: false, user: { telegramId: 990001, name: "Malika", locale: "ru", phone: null } });
  });

  it("finds the same user again and keeps an existing session for them", async () => {
    const initData = signedInitData({ id: 990002, first_name: "Bek", language_code: "uz" });
    const first = await signInWithInitData(db, initData, BOT_TOKEN, { now: NOW });
    if (!first.ok) throw new Error("first sign-in failed");
    const again = await signInWithInitData(db, initData, BOT_TOKEN, { now: NOW, currentUserId: first.user.id });
    expect(again).toMatchObject({ ok: true, reuseSession: true, user: { id: first.user.id } });
  });

  it("mints a new session when the browser holds someone else's", async () => {
    const result = await signInWithInitData(db, signedInitData({ id: 990003, first_name: "Ali" }), BOT_TOKEN, {
      now: NOW,
      currentUserId: "3f1c2a4e-9b7d-4c1e-8a2b-0d9e8f7a6b5c",
    });
    expect(result).toMatchObject({ ok: true, reuseSession: false });
  });

  it("creates no user for expired or forged initData", async () => {
    const expired = signedInitData({ id: 990004, first_name: "Old" }, Math.floor(NOW.getTime() / 1000) - 25 * 3600);
    expect(await signInWithInitData(db, expired, BOT_TOKEN, { now: NOW })).toEqual({ ok: false, reason: "expired" });
    expect(await signInWithInitData(db, signedInitData({ id: 990005, first_name: "X" }), "999:other", { now: NOW })).toEqual({
      ok: false,
      reason: "bad_hash",
    });
    const { rows } = await pool.query("select count(*)::int as n from users");
    expect(rows[0].n).toBe(0);
  });
});
