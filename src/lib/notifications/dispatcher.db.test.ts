import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { TelegramApiError, TelegramRateLimitError } from "@/lib/telegram/bot-api";
import { CLAIM_LEASE_MS, MAX_ATTEMPTS } from "./backoff";
import { processDueNotifications, type NotificationSender, type OutboundMessage } from "./dispatcher";
import { enqueueNotification } from "./enqueue";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set");
// This suite TRUNCATEs tables: never let it touch the app database.
const endpoint = (u?: string) => (u ? new URL(u).hostname.replace("-pooler", "") : undefined);
if ([process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED].some((u) => endpoint(u) === endpoint(url))) {
  throw new Error("TEST_DATABASE_URL points at the app database; refusing to run destructive tests");
}

const pool = new Pool({ connectionString: url, max: 10 });
const db = drizzle(pool, { schema, casing: "snake_case" });

const NOW = new Date("2027-01-15T10:00:00.000Z");
const data = {
  bookingId: "0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b",
  restaurantName: "Test Kitchen",
  startsAt: "2027-01-15T14:00:00.000Z",
  partySize: 2,
};

function recordingSender(fail?: (m: OutboundMessage, call: number) => unknown): NotificationSender & {
  sent: OutboundMessage[];
} {
  const sent: OutboundMessage[] = [];
  let call = 0;
  return {
    sent,
    async send(message) {
      const error = fail?.(message, call++);
      if (error) throw error;
      sent.push(message);
    },
  };
}

const enqueue = (chatId = "-100123") =>
  enqueueNotification(db, { channel: "telegram", chatId, kind: "booking_confirmed", locale: "ru", data, notBefore: NOW });

const byId = async (id: string) =>
  (await db.select().from(schema.notifications).where(eq(schema.notifications.id, id)))[0];

beforeEach(async () => {
  await db.execute(sql`TRUNCATE notifications`);
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE notifications`);
  await pool.end();
});

describe("processDueNotifications", () => {
  it("sends due rows and marks them sent", async () => {
    const { id } = await enqueue();
    const sender = recordingSender();
    const result = await processDueNotifications(db, sender, NOW);
    expect(result).toMatchObject({ claimed: 1, sent: 1, failed: 0, retried: 0 });
    expect(sender.sent[0]).toMatchObject({ channel: "telegram", recipient: "-100123", parseMode: "HTML" });
    expect(sender.sent[0].text).toContain("Бронь подтверждена");
    const row = await byId(id);
    expect(row.status).toBe("sent");
    expect(row.attempts).toBe(1);
    expect(row.sentAt).toEqual(NOW);
  });

  it("skips rows that are not due yet", async () => {
    await enqueue();
    const result = await processDueNotifications(db, recordingSender(), new Date(NOW.getTime() - 1000));
    expect(result.claimed).toBe(0);
  });

  it("never sends a row twice when two workers run at once", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => enqueue(String(i))));
    const a = recordingSender();
    const b = recordingSender();
    await Promise.all([processDueNotifications(db, a, NOW, 15), processDueNotifications(db, b, NOW, 15)]);
    const recipients = [...a.sent, ...b.sent].map((m) => m.recipient);
    expect(new Set(recipients).size).toBe(recipients.length);
    expect(recipients.length).toBe(20);
  });

  it("retries with backoff, then gives up after MAX_ATTEMPTS", async () => {
    const { id } = await enqueue();
    const sender = recordingSender(() => new TelegramApiError("sendMessage", 502, "Bad Gateway"));
    let now = NOW;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      await processDueNotifications(db, sender, now);
      const row = await byId(id);
      expect(row.attempts).toBe(attempt);
      if (attempt < MAX_ATTEMPTS) {
        expect(row.status).toBe("queued");
        expect(row.nextAttemptAt.getTime()).toBeGreaterThan(now.getTime());
        now = row.nextAttemptAt;
      } else {
        expect(row.status).toBe("failed");
        expect(row.error).toContain("Bad Gateway");
      }
    }
  });

  it("fails at once when the bot is blocked", async () => {
    const { id } = await enqueue();
    await processDueNotifications(db, recordingSender(() => new TelegramApiError("sendMessage", 403, "Forbidden")), NOW);
    expect((await byId(id)).status).toBe("failed");
  });

  it("fails rows with an invalid payload without sending", async () => {
    const [row] = await db
      .insert(schema.notifications)
      .values({ channel: "telegram", recipient: "1", payload: { kind: "nope" }, nextAttemptAt: NOW })
      .returning();
    const sender = recordingSender();
    await processDueNotifications(db, sender, NOW);
    expect(sender.sent).toHaveLength(0);
    expect((await byId(row.id)).status).toBe("failed");
  });

  it("puts the rest of the batch back on 429 without counting an attempt", async () => {
    const first = await enqueue("1");
    const second = await enqueue("2");
    const sender = recordingSender(() => new TelegramRateLimitError("sendMessage", "Too Many Requests", 30));
    const result = await processDueNotifications(db, sender, NOW);
    expect(result).toMatchObject({ claimed: 2, retried: 1, deferred: 1 });
    const rows = await Promise.all([byId(first.id), byId(second.id)]);
    const attempts = rows.map((r) => r.attempts).toSorted();
    expect(attempts).toEqual([0, 1]);
    for (const r of rows) expect(r.nextAttemptAt.getTime()).toBeGreaterThanOrEqual(NOW.getTime() + 30_000);
  });

  it("retries a row whose worker crashed once its lease ends", async () => {
    const { id } = await enqueue();
    // Simulate a crash: claim happened (attempts + lease) but no result was written.
    await db
      .update(schema.notifications)
      .set({ attempts: 1, nextAttemptAt: new Date(NOW.getTime() + CLAIM_LEASE_MS) })
      .where(eq(schema.notifications.id, id));
    expect((await processDueNotifications(db, recordingSender(), NOW)).claimed).toBe(0);
    const later = new Date(NOW.getTime() + CLAIM_LEASE_MS);
    expect((await processDueNotifications(db, recordingSender(), later)).sent).toBe(1);
  });

  it("fails rows abandoned after the final attempt", async () => {
    const { id } = await enqueue();
    await db
      .update(schema.notifications)
      .set({ attempts: MAX_ATTEMPTS, nextAttemptAt: NOW })
      .where(eq(schema.notifications.id, id));
    const result = await processDueNotifications(db, recordingSender(), NOW);
    expect(result.failed).toBe(1);
    expect((await byId(id)).status).toBe("failed");
  });
});
