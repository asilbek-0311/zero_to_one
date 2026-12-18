import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import {
  confirmLinkToken,
  consumeLinkToken,
  createLinkToken,
  deleteExpiredLinkTokens,
  getLinkTokenStatus,
  LINK_TOKEN_TTL_MS,
  parseStartPayload,
} from "./link-tokens";
import { openTestDb } from "./test-db";
import { hashToken } from "./tokens";
import { upsertTelegramUser } from "./users";

const { pool, db } = openTestDb();
const NOW = new Date("2027-01-15T12:00:00Z");
const later = (ms: number) => new Date(NOW.getTime() + ms);

let alice: string;
let bob: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE users, telegram_link_tokens CASCADE`);
  alice = (await upsertTelegramUser(db, { telegramId: 1, firstName: "Alice" })).id;
  bob = (await upsertTelegramUser(db, { telegramId: 2, firstName: "Bob" })).id;
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, telegram_link_tokens CASCADE`);
  await pool.end();
});

const login = { purpose: "login" as const };

describe("link tokens", () => {
  it("stores only the hash and expires in 15 minutes", async () => {
    const { token, expiresAt } = await createLinkToken(db, { ...login, now: NOW });
    expect(expiresAt.getTime()).toBe(NOW.getTime() + LINK_TOKEN_TTL_MS);
    const [row] = await db.select().from(schema.telegramLinkTokens);
    expect(row.tokenHash).toBe(hashToken(token));
    expect(await getLinkTokenStatus(db, { token, ...login, now: NOW })).toBe("pending");
  });

  it("goes pending -> confirmed -> consumed exactly once", async () => {
    const { token } = await createLinkToken(db, { ...login, now: NOW });
    expect(await consumeLinkToken(db, { token, ...login, now: NOW })).toBeNull(); // not confirmed yet

    const confirmed = await confirmLinkToken(db, { token, ...login, userId: alice, now: NOW });
    expect(confirmed?.userId).toBe(alice);
    expect(await getLinkTokenStatus(db, { token, ...login, now: NOW })).toBe("confirmed");

    const claim = await consumeLinkToken(db, { token, ...login, now: NOW });
    expect(claim).toMatchObject({ userId: alice, purpose: "login" });
    expect(await consumeLinkToken(db, { token, ...login, now: NOW })).toBeNull();
    expect(await getLinkTokenStatus(db, { token, ...login, now: NOW })).toBe("consumed");
  });

  it("lets only one of many parallel polls consume the token", async () => {
    const { token } = await createLinkToken(db, { ...login, now: NOW });
    await confirmLinkToken(db, { token, ...login, userId: alice, now: NOW });
    const results = await Promise.all(Array.from({ length: 8 }, () => consumeLinkToken(db, { token, ...login, now: NOW })));
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("re-confirming by the same user is idempotent; another user cannot take it over", async () => {
    const { token } = await createLinkToken(db, { ...login, now: NOW });
    expect(await confirmLinkToken(db, { token, ...login, userId: alice, now: NOW })).not.toBeNull();
    expect(await confirmLinkToken(db, { token, ...login, userId: alice, now: NOW })).not.toBeNull();
    expect(await confirmLinkToken(db, { token, ...login, userId: bob, now: NOW })).toBeNull();
    expect((await consumeLinkToken(db, { token, ...login, now: NOW }))?.userId).toBe(alice);
  });

  it("cannot be confirmed or consumed after expiry", async () => {
    const { token, expiresAt } = await createLinkToken(db, { ...login, now: NOW });
    expect(await confirmLinkToken(db, { token, ...login, userId: alice, now: expiresAt })).toBeNull();
    expect(await getLinkTokenStatus(db, { token, ...login, now: expiresAt })).toBe("expired");

    const second = await createLinkToken(db, { ...login, now: NOW });
    await confirmLinkToken(db, { token: second.token, ...login, userId: alice, now: NOW });
    expect(await consumeLinkToken(db, { token: second.token, ...login, now: later(LINK_TOKEN_TTL_MS) })).toBeNull();
  });

  it("does not cross purposes", async () => {
    const { token } = await createLinkToken(db, { purpose: "booking", now: NOW });
    expect(await confirmLinkToken(db, { token, ...login, userId: alice, now: NOW })).toBeNull();
    expect(await getLinkTokenStatus(db, { token, ...login, now: NOW })).toBe("not_found");
    const confirmed = await confirmLinkToken(db, { token, purpose: "booking", userId: alice, now: NOW });
    expect(confirmed?.purpose).toBe("booking");
    expect(await consumeLinkToken(db, { token, ...login, now: NOW })).toBeNull();
    expect(await consumeLinkToken(db, { token, purpose: "booking", now: NOW })).not.toBeNull();
  });

  it("rejects unknown and malformed tokens", async () => {
    expect(await getLinkTokenStatus(db, { token: "x", ...login, now: NOW })).toBe("not_found");
    expect(await confirmLinkToken(db, { token: "a".repeat(43), ...login, userId: alice, now: NOW })).toBeNull();
    expect(await consumeLinkToken(db, { token: "'; DROP TABLE users; --", ...login, now: NOW })).toBeNull();
  });

  it("cleans up expired tokens", async () => {
    await createLinkToken(db, { ...login, now: new Date(NOW.getTime() - LINK_TOKEN_TTL_MS - 1) });
    const live = await createLinkToken(db, { ...login, now: NOW });
    expect(await deleteExpiredLinkTokens(db, NOW)).toBe(1);
    const rows = await db
      .select()
      .from(schema.telegramLinkTokens)
      .where(eq(schema.telegramLinkTokens.tokenHash, hashToken(live.token)));
    expect(rows).toHaveLength(1);
  });
});

describe("parseStartPayload", () => {
  it("splits login_ and bk_ payloads", async () => {
    const { token } = await createLinkToken(db, { ...login, now: NOW });
    expect(parseStartPayload(`login_${token}`)).toEqual({ purpose: "login", token });
    expect(parseStartPayload(`bk_${token}`)).toEqual({ purpose: "booking", token });
    expect(parseStartPayload("login_short")).toBeNull();
    expect(parseStartPayload(`other_${token}`)).toBeNull();
    expect(parseStartPayload("")).toBeNull();
  });
});
