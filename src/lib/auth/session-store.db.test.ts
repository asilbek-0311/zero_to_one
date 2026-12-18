import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import {
  createSessionRecord,
  deleteExpiredSessions,
  deleteSessionByToken,
  deleteUserSessions,
  findUserBySessionToken,
  SESSION_TTL_MS,
} from "./session-store";
import { openTestDb } from "./test-db";
import { hashToken } from "./tokens";
import { InvalidPhoneError, PhoneInUseError, setVerifiedPhone, upsertTelegramUser } from "./users";

const { pool, db } = openTestDb();
const NOW = new Date("2027-01-15T12:00:00Z");

let userId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
});

beforeEach(async () => {
  await db.execute(sql`TRUNCATE users CASCADE`);
  const user = await upsertTelegramUser(db, { telegramId: 1001, firstName: "Aziz", languageCode: "ru" });
  userId = user.id;
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  await pool.end();
});

describe("sessions", () => {
  it("stores only the hash and finds the user by the raw token", async () => {
    const { token, expiresAt } = await createSessionRecord(db, userId, NOW);
    expect(expiresAt.getTime()).toBe(NOW.getTime() + SESSION_TTL_MS);

    const rows = await db.select().from(schema.sessions).where(eq(schema.sessions.userId, userId));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashToken(token));
    expect(rows[0].tokenHash).not.toContain(token);

    const user = await findUserBySessionToken(db, token, NOW);
    expect(user?.id).toBe(userId);
  });

  it("does not accept the stored hash as a token", async () => {
    const { token } = await createSessionRecord(db, userId, NOW);
    expect(await findUserBySessionToken(db, hashToken(token), NOW)).toBeNull();
  });

  it("rejects unknown, malformed and missing tokens", async () => {
    expect(await findUserBySessionToken(db, "a".repeat(43), NOW)).toBeNull();
    expect(await findUserBySessionToken(db, "nope", NOW)).toBeNull();
    expect(await findUserBySessionToken(db, undefined, NOW)).toBeNull();
  });

  it("expires after 30 days", async () => {
    const { token, expiresAt } = await createSessionRecord(db, userId, NOW);
    expect(await findUserBySessionToken(db, token, new Date(expiresAt.getTime() - 1))).not.toBeNull();
    expect(await findUserBySessionToken(db, token, expiresAt)).toBeNull();
  });

  it("deletes one session on logout and leaves others", async () => {
    const a = await createSessionRecord(db, userId, NOW);
    const b = await createSessionRecord(db, userId, NOW);
    await deleteSessionByToken(db, a.token);
    expect(await findUserBySessionToken(db, a.token, NOW)).toBeNull();
    expect(await findUserBySessionToken(db, b.token, NOW)).not.toBeNull();
    await deleteUserSessions(db, userId);
    expect(await findUserBySessionToken(db, b.token, NOW)).toBeNull();
  });

  it("cleans up expired sessions", async () => {
    await createSessionRecord(db, userId, new Date(NOW.getTime() - SESSION_TTL_MS - 1));
    const live = await createSessionRecord(db, userId, NOW);
    expect(await deleteExpiredSessions(db, NOW)).toBe(1);
    expect(await findUserBySessionToken(db, live.token, NOW)).not.toBeNull();
  });
});

describe("users", () => {
  it("upserts by telegram id without overwriting name or locale", async () => {
    const again = await upsertTelegramUser(db, {
      telegramId: 1001,
      firstName: "Renamed",
      username: "aziz_new",
      languageCode: "en",
    });
    expect(again.id).toBe(userId);
    expect(again.name).toBe("Aziz");
    expect(again.locale).toBe("ru");
    expect(again.telegramUsername).toBe("aziz_new");
  });

  it("stores a verified phone in E.164", async () => {
    const user = await setVerifiedPhone(db, userId, "998901234567");
    expect(user.phone).toBe("+998901234567");
    // Idempotent for the same user.
    expect((await setVerifiedPhone(db, userId, "+998 90 123 45 67")).phone).toBe("+998901234567");
  });

  it("refuses invalid phones and phones owned by another user", async () => {
    await expect(setVerifiedPhone(db, userId, "123")).rejects.toBeInstanceOf(InvalidPhoneError);
    const other = await upsertTelegramUser(db, { telegramId: 2002, firstName: "Other" });
    await setVerifiedPhone(db, other.id, "+998901112233");
    await expect(setVerifiedPhone(db, userId, "998901112233")).rejects.toBeInstanceOf(PhoneInUseError);
  });
});
