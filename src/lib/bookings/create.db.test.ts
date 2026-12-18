import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { localDateTime } from "@/lib/time";
import { createBooking, NoTableAvailableError, TableTakenError } from "./create";

/**
 * Runs against the Neon "test" branch (TEST_DATABASE_URL). Proves SPEC 16
 * milestone 3: double booking is impossible under concurrent requests.
 */
const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set");
// This suite TRUNCATEs tables: never let it touch the app database.
const endpoint = (u?: string) => (u ? new URL(u).hostname.replace("-pooler", "") : undefined);
if ([process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED].some((u) => endpoint(u) === endpoint(url))) {
  throw new Error("TEST_DATABASE_URL points at the app database; refusing to run destructive tests");
}

const pool = new Pool({ connectionString: url, max: 20 });
const db = drizzle(pool, { schema, casing: "snake_case" });

let branchId: string;
let tableA: string;
let tableB: string;
let guestId: string;

const START = localDateTime("2027-01-15", "19:00");
const PARALLEL = 12;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Test Kitchen", slug: "test-kitchen" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId: restaurant.id, name: "Test Kitchen", slug: "test-kitchen-centre", city: "tashkent" })
    .returning();
  branchId = branch.id;
  const [a, b] = await db
    .insert(schema.diningTables)
    .values([
      { branchId, label: "1", seatsMin: 1, seatsMax: 2 },
      { branchId, label: "2", seatsMin: 1, seatsMax: 4 },
    ])
    .returning();
  tableA = a.id;
  tableB = b.id;
  const [guest] = await db
    .insert(schema.guests)
    .values({ restaurantId: restaurant.id, branchId, name: "Test Guest", phone: "+998900000000" })
    .returning();
  guestId = guest.id;
});

beforeEach(async () => {
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  await pool.end();
});

const base = { partySize: 2, startsAt: START, status: "requested" as const, source: "web" as const, guestName: "Test" };
const booking = (extra: Partial<Parameters<typeof createBooking>[1]> = {}) =>
  createBooking(db, { ...base, branchId, guestId, ...extra });

describe("createBooking under concurrency", () => {
  it("lets exactly one of many parallel requests take the same table", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: PARALLEL }, () => booking({ tableId: tableA })),
    );
    const ok = results.filter((r) => r.status === "fulfilled");
    const taken = results.filter((r) => r.status === "rejected" && r.reason instanceof TableTakenError);
    expect(ok).toHaveLength(1);
    expect(taken).toHaveLength(PARALLEL - 1);
  });

  it("auto-picks distinct tables and rejects the rest when the room is full", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: PARALLEL }, () => booking()),
    );
    const booked = results.flatMap((r) => (r.status === "fulfilled" ? [r.value.tableId] : []));
    const rejected = results.filter((r) => r.status === "rejected");
    expect(booked.toSorted()).toEqual([tableA, tableB].toSorted());
    expect(rejected.every((r) => r.status === "rejected" && r.reason instanceof NoTableAvailableError)).toBe(true);
  });

  it("enforces the buffer: a booking starting inside the previous buffer is rejected", async () => {
    const first = await booking({ tableId: tableA });
    // Default: 120 min + 10 min buffer -> blocked until 21:10.
    const inBuffer = booking({ tableId: tableA, startsAt: first.endsAt });
    await expect(inBuffer).rejects.toBeInstanceOf(TableTakenError);
    const after = await booking({ tableId: tableA, startsAt: first.blockedUntil });
    expect(after.tableId).toBe(tableA);
  });

  it("frees a table once a pending hold has expired", async () => {
    const past = new Date(START.getTime() - 24 * 3600_000);
    await booking({ tableId: tableA, status: "pending", now: past });
    const afterHold = new Date(past.getTime() + 60 * 60_000); // hold is 15 min
    const later = await booking({ tableId: tableA, now: afterHold });
    expect(later.tableId).toBe(tableA);
    const expired = await db.select().from(schema.bookings).where(eq(schema.bookings.status, "expired"));
    expect(expired).toHaveLength(1);
  });

  it("does not block a table for cancelled bookings", async () => {
    const first = await booking({ tableId: tableA });
    await db.update(schema.bookings).set({ status: "cancelled" }).where(eq(schema.bookings.id, first.id));
    const again = await booking({ tableId: tableA });
    expect(again.tableId).toBe(tableA);
  });
});
