import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { createLinkToken, getLinkTokenStatus } from "@/lib/auth/link-tokens";
import { openTestDb } from "@/lib/auth/test-db";
import { localDateTime } from "@/lib/time";
import { confirmDraftForUser, releaseDraftForUser } from "./confirm-in-app";
import { createBooking } from "./create";

const { pool, db } = openTestDb();

const START = localDateTime("2027-03-13", "19:00");
const NOW = new Date(START.getTime() - 24 * 3600_000);

let branchId: string;
let guestId: string;
let otherId: string;
let noPhoneId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "App Kitchen", slug: "app-kitchen" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId: restaurant.id, name: "Centre", slug: "app-centre", city: "tashkent", staffChatId: -100777 })
    .returning();
  branchId = branch.id;
  await db.insert(schema.diningTables).values([1, 2].map((n) => ({ branchId, label: String(n), seatsMin: 1, seatsMax: 4 })));
  const users = await db
    .insert(schema.users)
    .values([
      { name: "Guest", telegramId: 880001, phone: "+998901110001" },
      { name: "Other", telegramId: 880002, phone: "+998901110002" },
      { name: "No Phone", telegramId: 880003 },
    ])
    .returning();
  [guestId, otherId, noPhoneId] = users.map((u) => u.id);
});

beforeEach(async () => {
  await db.delete(schema.notifications);
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
  await db.delete(schema.guests);
  await db.delete(schema.telegramLinkTokens);
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  await pool.end();
});

const draftBy = (createdByUserId?: string) =>
  createBooking(db, { branchId, partySize: 2, startsAt: START, status: "pending", source: "web", guestName: "Web", createdByUserId, now: NOW });

const statusOf = async (id: string) =>
  (await db.select({ s: schema.bookings.status }).from(schema.bookings).where(eq(schema.bookings.id, id)))[0]?.s;

describe("confirmDraftForUser", () => {
  it("finalizes the signed-in user's own draft and links them as the guest", async () => {
    const draft = await draftBy(guestId);
    const result = await confirmDraftForUser(db, { bookingId: draft.id, userId: guestId, now: NOW });
    expect(result).toEqual({ ok: true, status: "requested", bookingId: draft.id, recreated: false });
    expect(await statusOf(draft.id)).toBe("requested");
    const [guest] = await db.select().from(schema.guests);
    expect(guest).toMatchObject({ userId: guestId, phone: "+998901110001" });
  });

  it("refuses another user's draft and leaves it pending", async () => {
    const draft = await draftBy(guestId);
    expect(await confirmDraftForUser(db, { bookingId: draft.id, userId: otherId, now: NOW })).toEqual({ ok: false, reason: "forbidden" });
    expect(await statusOf(draft.id)).toBe("pending");
  });

  it("refuses an anonymous web draft (it must go through the deep link)", async () => {
    const draft = await draftBy();
    expect(await confirmDraftForUser(db, { bookingId: draft.id, userId: guestId, now: NOW })).toEqual({ ok: false, reason: "forbidden" });
  });

  it("refuses while the user has no verified phone", async () => {
    const draft = await draftBy(noPhoneId);
    expect(await confirmDraftForUser(db, { bookingId: draft.id, userId: noPhoneId, now: NOW })).toEqual({ ok: false, reason: "phone_required" });
    expect(await statusOf(draft.id)).toBe("pending");
  });

  it("answers not_found for an unknown booking", async () => {
    const result = await confirmDraftForUser(db, { bookingId: "3f1c2a4e-9b7d-4c1e-8a2b-0d9e8f7a6b5c", userId: guestId, now: NOW });
    expect(result).toEqual({ ok: false, reason: "not_found" });
  });

  it("is idempotent for a repeated tap", async () => {
    const draft = await draftBy(guestId);
    await confirmDraftForUser(db, { bookingId: draft.id, userId: guestId, now: NOW });
    expect(await confirmDraftForUser(db, { bookingId: draft.id, userId: guestId, now: NOW })).toMatchObject({ ok: true, status: "requested" });
  });
});

describe("releaseDraftForUser", () => {
  it("releases the owner's pending draft and expires its unused deep link", async () => {
    const draft = await draftBy(guestId);
    const link = await createLinkToken(db, { purpose: "booking", bookingId: draft.id, now: NOW });
    expect(await releaseDraftForUser(db, { bookingId: draft.id, userId: guestId, now: NOW })).toBe(true);
    expect(await statusOf(draft.id)).toBe("expired");
    expect(await getLinkTokenStatus(db, { token: link.token, purpose: "booking", now: NOW })).toBe("expired");
  });

  it("does nothing for someone else's draft", async () => {
    const draft = await draftBy(guestId);
    expect(await releaseDraftForUser(db, { bookingId: draft.id, userId: otherId, now: NOW })).toBe(false);
    expect(await statusOf(draft.id)).toBe("pending");
  });
});
