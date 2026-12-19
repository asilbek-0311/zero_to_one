import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { cleanupExpired } from "./cleanup";
import { closeStaleBookings, completeClearingBookings } from "./close-bookings";
import { expirePendingHolds } from "./expire-holds";
import { markNoShows } from "./no-shows";
import { enqueueReminders } from "./reminders";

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
const HOUR = 3600_000;
const at = (offsetMs: number) => new Date(NOW.getTime() + offsetMs);

let branchId: string;
let tableIds: string[];
let guestWithTelegram: string;
let guestWithoutTelegram: string;
let userId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, rate_limits CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Jobs Kitchen", slug: "jobs-kitchen" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId: restaurant.id, name: "Centre", slug: "jobs-kitchen-centre", city: "tashkent", addressRu: "ул. Тест, 1" })
    .returning();
  branchId = branch.id;
  const tables = await db
    .insert(schema.diningTables)
    .values(Array.from({ length: 8 }, (_, i) => ({ branchId, label: String(i + 1), seatsMin: 1, seatsMax: 4 })))
    .returning();
  tableIds = tables.map((t) => t.id);
  const [user] = await db
    .insert(schema.users)
    .values({ name: "Guest", phone: "+998900000001", telegramId: 555_000_111, locale: "ru" })
    .returning();
  userId = user.id;
  const [g1, g2] = await db
    .insert(schema.guests)
    .values([
      { restaurantId: restaurant.id, branchId, userId, name: "Guest", phone: "+998900000001" },
      { restaurantId: restaurant.id, branchId, name: "Phone guest", phone: "+998900000002" },
    ])
    .returning();
  guestWithTelegram = g1.id;
  guestWithoutTelegram = g2.id;
});

beforeEach(async () => {
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
  await db.execute(sql`TRUNCATE notifications, rate_limits`);
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, rate_limits CASCADE`);
  await pool.end();
});

type Status = (typeof schema.bookings.$inferInsert)["status"];
let nextTable = 0;

async function insertBooking(status: Status, startsAt: Date, extra: Partial<typeof schema.bookings.$inferInsert> = {}) {
  const [row] = await db
    .insert(schema.bookings)
    .values({
      branchId,
      tableId: tableIds[nextTable++ % tableIds.length],
      guestId: status === "pending" || status === "expired" ? undefined : guestWithTelegram,
      partySize: 2,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 2 * HOUR),
      blockedUntil: new Date(startsAt.getTime() + 2 * HOUR + 10 * 60_000),
      status,
      source: "web",
      ...extra,
    })
    .returning();
  return row;
}

const eventsFor = (bookingId: string) =>
  db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.bookingId, bookingId));
const statusOf = async (id: string) =>
  (await db.select({ s: schema.bookings.status }).from(schema.bookings).where(eq(schema.bookings.id, id)))[0]?.s;

describe("expirePendingHolds", () => {
  it("expires only holds past expires_at and writes events", async () => {
    const old = await insertBooking("pending", at(24 * HOUR), { expiresAt: at(-60_000) });
    const fresh = await insertBooking("pending", at(25 * HOUR), { expiresAt: at(60_000) });
    expect(await expirePendingHolds(db, NOW)).toBe(1);
    expect(await statusOf(old.id)).toBe("expired");
    expect(await statusOf(fresh.id)).toBe("pending");
    const events = await eventsFor(old.id);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "expired", fromStatus: "pending", toStatus: "expired" });
    expect(await expirePendingHolds(db, NOW)).toBe(0);
  });
});

describe("enqueueReminders", () => {
  it("queues one reminder for confirmed bookings 2-3 hours out", async () => {
    const due = await insertBooking("confirmed", at(2.5 * HOUR));
    const tooSoon = await insertBooking("confirmed", at(1.5 * HOUR));
    const tooLate = await insertBooking("confirmed", at(3.5 * HOUR));
    const requested = await insertBooking("requested", at(2.5 * HOUR));
    const noTelegram = await insertBooking("confirmed", at(2.6 * HOUR), { guestId: guestWithoutTelegram });

    expect(await enqueueReminders(db, NOW)).toBe(1);
    expect(await enqueueReminders(db, NOW)).toBe(0); // exactly once

    const queued = await db.select().from(schema.notifications);
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ channel: "telegram", recipient: "555000111", userId, status: "queued" });
    expect(queued[0].payload).toMatchObject({
      kind: "booking_reminder",
      locale: "ru",
      data: { bookingId: due.id, restaurantName: "Jobs Kitchen", branchName: "Centre", address: "ул. Тест, 1" },
    });

    const reminded = await db
      .select({ id: schema.bookings.id, at: schema.bookings.reminderSentAt })
      .from(schema.bookings)
      .where(eq(schema.bookings.branchId, branchId));
    const sentFor = reminded.filter((r) => r.at).map((r) => r.id);
    expect(sentFor).toEqual([due.id]);
    for (const b of [tooSoon, tooLate, requested, noTelegram]) expect(sentFor).not.toContain(b.id);
  });
});

describe("markNoShows", () => {
  it("marks still-confirmed past bookings no_show and leaves others", async () => {
    const missed = await insertBooking("confirmed", at(-5 * HOUR));
    const ongoing = await insertBooking("confirmed", at(-1 * HOUR));
    const seated = await insertBooking("seated", at(-5 * HOUR));
    expect(await markNoShows(db, NOW)).toBe(1);
    expect(await statusOf(missed.id)).toBe("no_show");
    expect(await statusOf(ongoing.id)).toBe("confirmed");
    expect(await statusOf(seated.id)).toBe("seated");
    expect((await eventsFor(missed.id))[0]).toMatchObject({ type: "no_show", toStatus: "no_show" });
  });

  it("does not guess for restaurants that Joyband books by phone", async () => {
    const past = await insertBooking("confirmed", at(-5 * HOUR));
    await db.update(schema.branches).set({ bookingVia: "joyband" }).where(eq(schema.branches.id, branchId));
    try {
      expect(await markNoShows(db, NOW)).toBe(0);
      expect(await statusOf(past.id)).toBe("confirmed");
    } finally {
      await db.update(schema.branches).set({ bookingVia: "restaurant" }).where(eq(schema.branches.id, branchId));
    }
  });
});

describe("completeClearingBookings", () => {
  it("completes clearing bookings once branch clearingMinutes have passed", async () => {
    await db.update(schema.branches).set({ bookingSettings: { clearingMinutes: 15 } }).where(eq(schema.branches.id, branchId));
    const due = await insertBooking("clearing", at(-2 * HOUR), { clearedAt: at(-16 * 60_000) });
    const fresh = await insertBooking("clearing", at(-2 * HOUR), { clearedAt: at(-5 * 60_000) });
    const seated = await insertBooking("seated", at(-2 * HOUR));

    expect(await completeClearingBookings(db, NOW)).toEqual({ done: 1, failed: 0 });
    expect(await completeClearingBookings(db, NOW)).toEqual({ done: 0, failed: 0 });
    expect(await statusOf(due.id)).toBe("completed");
    expect(await statusOf(fresh.id)).toBe("clearing");
    expect(await statusOf(seated.id)).toBe("seated");

    const [row] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, due.id));
    expect(row.completedAt?.getTime()).toBe(NOW.getTime());
    expect((await eventsFor(due.id))[0]).toMatchObject({
      type: "status_changed",
      fromStatus: "clearing",
      toStatus: "completed",
      meta: { actor: "system", reason: "clearing_elapsed" },
    });
    await db.update(schema.branches).set({ bookingSettings: {} }).where(eq(schema.branches.id, branchId));
  });
});

describe("closeStaleBookings", () => {
  it("closes stale seated and clearing bookings at 04:00 without touching ongoing ones", async () => {
    const staleSeated = await insertBooking("seated", at(-5 * HOUR));
    const ongoingSeated = await insertBooking("seated", at(-1 * HOUR));
    const staleClearing = await insertBooking("clearing", at(-1 * HOUR), { clearedAt: at(-2 * 60_000) });
    const confirmed = await insertBooking("confirmed", at(-5 * HOUR));

    expect(await closeStaleBookings(db, NOW)).toEqual({ done: 2, failed: 0 });
    expect(await closeStaleBookings(db, NOW)).toEqual({ done: 0, failed: 0 });
    expect(await statusOf(staleSeated.id)).toBe("completed");
    expect(await statusOf(staleClearing.id)).toBe("completed");
    expect(await statusOf(ongoingSeated.id)).toBe("seated");
    expect(await statusOf(confirmed.id)).toBe("confirmed");
    expect((await eventsFor(staleSeated.id))[0]).toMatchObject({
      type: "status_changed",
      fromStatus: "seated",
      toStatus: "completed",
      meta: { actor: "system", reason: "end_of_day" },
    });
  });
});

describe("cleanupExpired", () => {
  it("deletes expired sessions, old tokens, stale rate limits, old drafts and old messages", async () => {
    await db.insert(schema.sessions).values([
      { userId, tokenHash: "expired", expiresAt: at(-HOUR) },
      { userId, tokenHash: "live", expiresAt: at(HOUR) },
    ]);
    await db.insert(schema.telegramLinkTokens).values([
      { tokenHash: "old", purpose: "login", expiresAt: at(-48 * HOUR) },
      { tokenHash: "recent", purpose: "login", expiresAt: at(-HOUR) },
    ]);
    await db.insert(schema.rateLimits).values([
      { key: "ip:old", count: 3, windowEndsAt: at(-HOUR) },
      { key: "ip:live", count: 1, windowEndsAt: at(HOUR) },
    ]);
    const oldDraft = await insertBooking("expired", at(-10 * 24 * HOUR), {
      expiresAt: at(-10 * 24 * HOUR),
      updatedAt: at(-8 * 24 * HOUR),
    });
    const newDraft = await insertBooking("expired", at(-HOUR), { expiresAt: at(-HOUR), updatedAt: at(-HOUR) });
    const payload = { kind: "booking_confirmed" };
    await db.insert(schema.notifications).values([
      { channel: "telegram", recipient: "1", payload, status: "sent", updatedAt: at(-31 * 24 * HOUR) },
      { channel: "telegram", recipient: "2", payload, status: "sent", updatedAt: at(-HOUR) },
      { channel: "telegram", recipient: "3", payload, status: "queued", updatedAt: at(-31 * 24 * HOUR) },
    ]);

    const [restaurant] = await db.select({ id: schema.restaurants.id }).from(schema.restaurants).limit(1);
    const invite = (tokenHash: string, values: Partial<typeof schema.staffInvites.$inferInsert>) => ({
      tokenHash,
      restaurantId: restaurant.id,
      role: "host" as const,
      expiresAt: at(HOUR),
      ...values,
    });
    await db.insert(schema.staffInvites).values([
      invite("revoked-old", { revokedAt: at(-31 * 24 * HOUR) }),
      invite("revoked-recent", { revokedAt: at(-HOUR) }),
      invite("expired-old", { expiresAt: at(-31 * 24 * HOUR) }),
      invite("expired-recent", { expiresAt: at(-HOUR) }),
      invite("accepted-old", { expiresAt: at(-31 * 24 * HOUR), acceptedAt: at(-40 * 24 * HOUR) }),
      invite("open", {}),
    ]);

    const result = await cleanupExpired(db, NOW);
    expect(result).toEqual({
      sessions: 1,
      linkTokens: 1,
      rateLimits: 1,
      expiredDrafts: 1,
      notifications: 1,
      staffInvites: 2,
    });
    const left = (await db.select({ tokenHash: schema.staffInvites.tokenHash }).from(schema.staffInvites)).map((r) => r.tokenHash);
    expect(left.sort()).toEqual(["accepted-old", "expired-recent", "open", "revoked-recent"]);
    expect(await statusOf(oldDraft.id)).toBeUndefined();
    expect(await statusOf(newDraft.id)).toBe("expired");
  });
});
