import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { createLinkToken } from "@/lib/auth/link-tokens";
import { openTestDb } from "@/lib/auth/test-db";
import { localDateTime } from "@/lib/time";
import { createBooking } from "./create";
import { finalizeDraft } from "./finalize-draft";

const { pool, db } = openTestDb();

const STAFF_CHAT = -100888;
const START = localDateTime("2027-03-11", "19:00");
const NOW = new Date(START.getTime() - 24 * 3600_000);
const AFTER_HOLD = new Date(NOW.getTime() + 20 * 60_000); // hold is 15 min

let restaurantId: string;
let branchId: string;
let tableA: string;
let userId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Final Kitchen", slug: "final-kitchen" }).returning();
  restaurantId = restaurant.id;
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId, name: "Centre", slug: "final-centre", city: "tashkent", staffChatId: STAFF_CHAT })
    .returning();
  branchId = branch.id;
  const [a] = await db.insert(schema.diningTables).values([{ branchId, label: "1", seatsMin: 1, seatsMax: 4 }]).returning();
  tableA = a.id;
  const [user] = await db
    .insert(schema.users)
    .values({ name: "Dilnoza", telegramId: 777001, locale: "uz", phone: "+998901230001" })
    .returning();
  userId = user.id;
});

beforeEach(async () => {
  await db.delete(schema.notifications);
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
  await db.delete(schema.guests);
  await db.delete(schema.diningTables).where(eq(schema.diningTables.label, "2"));
  await db.update(schema.branches).set({ bookingSettings: {} }).where(eq(schema.branches.id, branchId));
  await db.update(schema.users).set({ phone: "+998901230001" }).where(eq(schema.users.id, userId));
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  await pool.end();
});

const draft = (extra: Partial<Parameters<typeof createBooking>[1]> = {}) =>
  createBooking(db, {
    branchId,
    partySize: 2,
    startsAt: START,
    status: "pending",
    source: "web",
    guestName: "Dilnoza B.",
    occasion: "Birthday",
    tableId: tableA,
    now: NOW,
    ...extra,
  });

/** A phone booking by someone else on table 1 at the same time. */
const otherBooking = () => ({
  branchId,
  partySize: 2,
  startsAt: START,
  status: "requested" as const,
  source: "phone" as const,
  tableId: tableA,
  guestId: otherGuestId,
});
let otherGuestId: string;

describe("finalizeDraft", () => {
  beforeEach(async () => {
    const [g] = await db.insert(schema.guests).values({ restaurantId, name: "Walk", phone: "+998909999999" }).returning();
    otherGuestId = g.id;
  });

  it("turns a draft into a requested booking, links a CRM guest and alerts staff", async () => {
    const d = await draft();
    const result = await finalizeDraft(db, { bookingId: d.id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, status: "requested", recreated: false, alreadyFinalized: false });
    if (!result.ok) throw new Error("unreachable");
    expect(result.booking.expiresAt).toBeNull();
    expect(result.booking.guestName).toBe("Dilnoza B.");

    const [guest] = await db.select().from(schema.guests).where(eq(schema.guests.userId, userId));
    expect(guest).toMatchObject({ restaurantId, userId, phone: "+998901230001", telegramId: 777001, name: "Dilnoza" });
    expect(result.booking.guestId).toBe(guest.id);

    const [n] = await db.select().from(schema.notifications);
    expect(n.recipient).toBe(String(STAFF_CHAT));
    expect(n.payload).toMatchObject({
      kind: "booking_requested",
      data: { bookingId: d.id, guestPhone: "+998901230001", guestName: "Dilnoza B.", occasion: "Birthday", tableLabel: "1" },
    });
    const [ev] = await db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.type, "finalized"));
    expect(ev).toMatchObject({ bookingId: d.id, fromStatus: "pending", toStatus: "requested", actorUserId: userId });
  });

  it("reuses the CRM row for the same restaurant and phone", async () => {
    const [existing] = await db
      .insert(schema.guests)
      .values({ restaurantId, name: "Dilnoza (VIP)", phone: "+998901230001", notes: "window seat" })
      .returning();
    const result = await finalizeDraft(db, { bookingId: (await draft()).id, userId, now: NOW });
    expect(result.ok && result.booking.guestId).toBe(existing.id);
    const guests = await db.select().from(schema.guests).where(eq(schema.guests.phone, "+998901230001"));
    expect(guests).toHaveLength(1);
    expect(guests[0]).toMatchObject({ name: "Dilnoza (VIP)", notes: "window seat", userId });
  });

  it("auto-confirms when the branch says so and messages the guest instead", async () => {
    await db.update(schema.branches).set({ bookingSettings: { autoConfirm: true } }).where(eq(schema.branches.id, branchId));
    const result = await finalizeDraft(db, { bookingId: (await draft()).id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, status: "confirmed" });
    const [n] = await db.select().from(schema.notifications);
    expect(n.recipient).toBe("777001");
    expect(n.payload).toMatchObject({ kind: "booking_confirmed", locale: "uz" });
  });

  it("is idempotent for the same user and refuses another user", async () => {
    const d = await draft();
    await finalizeDraft(db, { bookingId: d.id, userId, now: NOW });
    const again = await finalizeDraft(db, { bookingId: d.id, userId, now: NOW });
    expect(again).toMatchObject({ ok: true, alreadyFinalized: true, status: "requested" });
    expect(await db.select().from(schema.notifications)).toHaveLength(1);

    const [other] = await db.insert(schema.users).values({ name: "Other", telegramId: 777002, phone: "+998901230002" }).returning();
    expect(await finalizeDraft(db, { bookingId: d.id, userId: other.id, now: NOW })).toEqual({ ok: false, reason: "not_pending" });
    await db.delete(schema.users).where(eq(schema.users.id, other.id));
  });

  it("requires a verified phone", async () => {
    await db.update(schema.users).set({ phone: null }).where(eq(schema.users.id, userId));
    const d = await draft();
    expect(await finalizeDraft(db, { bookingId: d.id, userId, now: NOW })).toEqual({ ok: false, reason: "phone_required" });
    const [still] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, d.id));
    expect(still.status).toBe("pending");
  });

  it("re-books the same slot after the hold expired and moves the link token", async () => {
    const d = await draft();
    const link = await createLinkToken(db, { purpose: "booking", bookingId: d.id, now: NOW });
    const result = await finalizeDraft(db, { bookingId: d.id, userId, now: AFTER_HOLD });
    expect(result).toMatchObject({ ok: true, status: "requested", recreated: true });
    if (!result.ok) throw new Error("unreachable");
    expect(result.booking.id).not.toBe(d.id);
    expect(result.booking.tableId).toBe(tableA);
    expect(result.booking.startsAt.getTime()).toBe(START.getTime());
    expect(result.booking.occasion).toBe("Birthday");

    const [old] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, d.id));
    expect(old.status).toBe("expired");
    const [token] = await db.select().from(schema.telegramLinkTokens);
    expect(token.bookingId).toBe(result.booking.id);
    expect(link.token).toBeTruthy();
  });

  it("reports slot_taken when the only table was taken after the hold expired", async () => {
    const d = await draft();
    // createBooking releases the expired hold first, then takes table 1.
    await createBooking(db, { ...otherBooking(), now: AFTER_HOLD });
    expect(await finalizeDraft(db, { bookingId: d.id, userId, now: AFTER_HOLD })).toEqual({ ok: false, reason: "slot_taken" });
  });

  it("moves to another free table when the old one was taken", async () => {
    const [b] = await db.insert(schema.diningTables).values({ branchId, label: "2", seatsMin: 1, seatsMax: 4 }).returning();
    const d = await draft();
    await createBooking(db, { ...otherBooking(), now: AFTER_HOLD });
    const result = await finalizeDraft(db, { bookingId: d.id, userId, now: AFTER_HOLD });
    expect(result).toMatchObject({ ok: true, recreated: true });
    expect(result.ok && result.booking.tableId).toBe(b.id);
  });

  it("reports not_found for an unknown booking", async () => {
    expect(await finalizeDraft(db, { bookingId: "00000000-0000-4000-8000-000000000000", userId, now: NOW })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});
