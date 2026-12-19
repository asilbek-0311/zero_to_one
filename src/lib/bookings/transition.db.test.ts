import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { openTestDb } from "@/lib/auth/test-db";
import { localDateTime } from "@/lib/time";
import { createBooking } from "./create";
import { InvalidTransitionError } from "./state-machine";
import { BookingNotFoundError, transitionBooking } from "./transition";

const { pool, db } = openTestDb();

const STAFF_CHAT = -100777;
const GUEST_TG = 555001;
const START = localDateTime("2027-03-10", "19:00");
const NOW = new Date(START.getTime() - 24 * 3600_000);

let branchId: string;
let guestId: string;
let userId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Trans Kitchen", slug: "trans-kitchen" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId: restaurant.id, name: "Centre", slug: "trans-centre", city: "tashkent", staffChatId: STAFF_CHAT, addressRu: "ул. Тест, 1" })
    .returning();
  branchId = branch.id;
  await db.insert(schema.diningTables).values({ branchId, label: "7", seatsMin: 1, seatsMax: 4 });
  const [user] = await db.insert(schema.users).values({ name: "Guest", telegramId: GUEST_TG, locale: "ru", phone: "+998901110001" }).returning();
  userId = user.id;
  const [guest] = await db
    .insert(schema.guests)
    .values({ restaurantId: restaurant.id, branchId, userId, name: "Guest", phone: "+998901110001" })
    .returning();
  guestId = guest.id;
});

const ORIGINAL_OPS_CHAT = process.env.TELEGRAM_STAFF_CHAT_ID;

beforeEach(async () => {
  delete process.env.TELEGRAM_STAFF_CHAT_ID;
  await db.delete(schema.notifications);
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
});

afterAll(async () => {
  if (ORIGINAL_OPS_CHAT === undefined) delete process.env.TELEGRAM_STAFF_CHAT_ID;
  else process.env.TELEGRAM_STAFF_CHAT_ID = ORIGINAL_OPS_CHAT;
  await db.execute(sql`TRUNCATE restaurants, users, notifications, telegram_link_tokens CASCADE`);
  await pool.end();
});

const requested = (extra: Partial<Parameters<typeof createBooking>[1]> = {}) =>
  createBooking(db, { branchId, guestId, partySize: 2, startsAt: START, status: "requested", source: "web", now: NOW, ...extra });

const notifications = () => db.select().from(schema.notifications);
const events = (bookingId: string) =>
  db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.bookingId, bookingId)).orderBy(schema.bookingEvents.createdAt);

describe("transitionBooking", () => {
  it("confirms, writes an event and queues booking_confirmed to the guest", async () => {
    const booking = await requested();
    const updated = await transitionBooking(db, { bookingId: booking.id, to: "confirmed", actor: { type: "staff", userId }, now: NOW });
    expect(updated.status).toBe("confirmed");

    const evs = await events(booking.id);
    expect(evs.at(-1)).toMatchObject({ type: "status_changed", fromStatus: "requested", toStatus: "confirmed", actorUserId: userId });
    expect(evs.at(-1)?.meta).toMatchObject({ actor: "staff" });

    const [n] = await notifications();
    expect(n.recipient).toBe(String(GUEST_TG));
    expect(n.payload).toMatchObject({ kind: "booking_confirmed", locale: "ru", data: { bookingId: booking.id, tableLabel: "7", address: "ул. Тест, 1" } });
  });

  it("declines and tells the guest", async () => {
    const booking = await requested();
    await transitionBooking(db, { bookingId: booking.id, to: "declined", actor: { type: "staff" }, reason: "full", now: NOW });
    const [n] = await notifications();
    expect(n.payload).toMatchObject({ kind: "booking_declined" });
    expect((await events(booking.id)).at(-1)?.meta).toMatchObject({ reason: "full" });
  });

  it("guest cancellation sets cancelled fields and alerts the staff chat", async () => {
    const booking = await requested({ status: "confirmed" });
    const updated = await transitionBooking(db, { bookingId: booking.id, to: "cancelled", actor: { type: "guest", userId }, now: NOW });
    expect(updated.cancelledAt?.getTime()).toBe(NOW.getTime());
    expect(updated.cancelledBy).toBe("guest");
    const [n] = await notifications();
    expect(n.recipient).toBe(String(STAFF_CHAT));
    expect(n.payload).toMatchObject({ kind: "booking_cancelled", data: { audience: "staff" } });
  });

  it("staff cancellation tells the guest", async () => {
    const booking = await requested({ status: "confirmed" });
    const updated = await transitionBooking(db, { bookingId: booking.id, to: "cancelled", actor: { type: "staff" }, now: NOW });
    expect(updated.cancelledBy).toBe("staff");
    const [n] = await notifications();
    expect(n.recipient).toBe(String(GUEST_TG));
    expect(n.payload).toMatchObject({ kind: "booking_cancelled", data: { audience: "guest" } });
  });

  it("sets seated, cleared and completed timestamps", async () => {
    const booking = await requested({ status: "confirmed" });
    const t1 = new Date(START.getTime() + 60_000);
    const t2 = new Date(START.getTime() + 90 * 60_000);
    const t3 = new Date(START.getTime() + 100 * 60_000);
    const seated = await transitionBooking(db, { bookingId: booking.id, to: "seated", actor: { type: "staff" }, now: t1 });
    expect(seated.seatedAt?.getTime()).toBe(t1.getTime());
    const clearing = await transitionBooking(db, { bookingId: booking.id, to: "clearing", actor: { type: "staff" }, now: t2 });
    expect(clearing.clearedAt?.getTime()).toBe(t2.getTime());
    const done = await transitionBooking(db, { bookingId: booking.id, to: "completed", actor: { type: "system" }, now: t3 });
    expect(done.completedAt?.getTime()).toBe(t3.getTime());
    expect(done.clearedAt?.getTime()).toBe(t2.getTime());
    expect((await events(booking.id)).map((e) => e.toStatus)).toEqual(["confirmed", "seated", "clearing", "completed"]);
    // Only the staff cleaning prompt and the delayed thank-you are queued.
    expect((await notifications()).map((n) => (n.payload as { kind: string }).kind).sort()).toEqual(["table_cleaning", "visit_thanks"]);
  });

  describe("table cleaning and thank-you messages", () => {
    const originalSite = process.env.NEXT_PUBLIC_SITE_URL;
    beforeEach(() => {
      process.env.NEXT_PUBLIC_SITE_URL = "https://joyband.test";
    });
    afterAll(() => {
      if (originalSite === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else process.env.NEXT_PUBLIC_SITE_URL = originalSite;
    });

    const seatedBooking = async () => {
      const booking = await requested({ status: "confirmed" });
      await transitionBooking(db, { bookingId: booking.id, to: "seated", actor: { type: "staff" }, now: START });
      return booking;
    };

    it("queues the staff Table cleaned prompt when a booking enters clearing", async () => {
      const booking = await seatedBooking();
      await transitionBooking(db, { bookingId: booking.id, to: "clearing", actor: { type: "staff", userId }, now: START });
      const [n] = await notifications();
      expect(n.recipient).toBe(String(STAFF_CHAT));
      expect(n.payload).toMatchObject({ kind: "table_cleaning", locale: "uz", data: { bookingId: booking.id, tableLabel: "7" } });
    });

    it("does not prompt staff when seated goes straight to completed", async () => {
      const booking = await seatedBooking();
      await transitionBooking(db, { bookingId: booking.id, to: "completed", actor: { type: "staff" }, now: START });
      expect((await notifications()).map((n) => (n.payload as { kind: string }).kind)).toEqual(["visit_thanks"]);
    });

    it("queues a thank-you 30 minutes after completion with a link to the restaurant page", async () => {
      const booking = await seatedBooking();
      await transitionBooking(db, { bookingId: booking.id, to: "clearing", actor: { type: "staff" }, now: START });
      await db.delete(schema.notifications);
      const done = new Date(START.getTime() + 2 * 3600_000);
      await transitionBooking(db, { bookingId: booking.id, to: "completed", actor: { type: "system" }, reason: "clearing_elapsed", now: done });
      const [n] = await notifications();
      expect(n.recipient).toBe(String(GUEST_TG));
      expect(n.nextAttemptAt.getTime()).toBe(done.getTime() + 30 * 60_000);
      expect(n.payload).toMatchObject({
        kind: "visit_thanks",
        locale: "ru",
        data: { restaurantName: "Trans Kitchen", bookAgainUrl: "https://joyband.test/ru/r/trans-kitchen" },
      });
    });

    it("sends no thank-you for the end-of-day sweep, walk-ins without Telegram, no_show or cancelled", async () => {
      const sweep = await seatedBooking();
      await transitionBooking(db, { bookingId: sweep.id, to: "completed", actor: { type: "system" }, reason: "end_of_day", now: START });
      expect(await notifications()).toHaveLength(0);

      const walkIn = await createBooking(db, { branchId, partySize: 2, startsAt: START, status: "seated", source: "walk_in", guestName: "Walk", now: START });
      await transitionBooking(db, { bookingId: walkIn.id, to: "completed", actor: { type: "staff" }, now: START });
      expect(await notifications()).toHaveLength(0);

      const noShow = await requested({ status: "confirmed", startsAt: new Date(START.getTime() + 24 * 3600_000) });
      await transitionBooking(db, { bookingId: noShow.id, to: "no_show", actor: { type: "system" }, now: START });
      const cancelled = await requested({ status: "confirmed", startsAt: new Date(START.getTime() + 48 * 3600_000) });
      await transitionBooking(db, { bookingId: cancelled.id, to: "cancelled", actor: { type: "guest" }, now: NOW });
      const kinds = (await notifications()).map((n) => (n.payload as { kind: string }).kind);
      expect(kinds).not.toContain("visit_thanks");
    });
  });

  it("expiring a draft clears its hold and notifies nobody", async () => {
    const draft = await createBooking(db, { branchId, partySize: 2, startsAt: START, status: "pending", source: "web", now: NOW });
    const updated = await transitionBooking(db, { bookingId: draft.id, to: "expired", actor: { type: "guest" }, now: NOW });
    expect(updated.expiresAt).toBeNull();
    expect(await notifications()).toHaveLength(0);
  });

  it("cannot cancel a guest-less draft (bookings_guest_check); drafts are expired instead", async () => {
    const draft = await createBooking(db, { branchId, partySize: 2, startsAt: START, status: "pending", source: "web", now: NOW });
    await expect(
      transitionBooking(db, { bookingId: draft.id, to: "cancelled", actor: { type: "guest" }, now: NOW }),
    ).rejects.toThrow();
    const [still] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, draft.id));
    expect(still.status).toBe("pending");
  });

  it("rejects invalid transitions and unknown bookings without side effects", async () => {
    const booking = await requested();
    await expect(
      transitionBooking(db, { bookingId: booking.id, to: "completed", actor: { type: "staff" }, now: NOW }),
    ).rejects.toBeInstanceOf(InvalidTransitionError);
    expect(await events(booking.id)).toHaveLength(1);
    expect(await notifications()).toHaveLength(0);
    await expect(
      transitionBooking(db, { bookingId: "00000000-0000-4000-8000-000000000000", to: "confirmed", actor: { type: "staff" } }),
    ).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it("guest cancellation alerts both branch and central ops groups when both are configured", async () => {
    process.env.TELEGRAM_STAFF_CHAT_ID = "-100999";
    const booking = await requested({ status: "confirmed" });
    await transitionBooking(db, { bookingId: booking.id, to: "cancelled", actor: { type: "guest", userId }, now: NOW });
    const rows = await notifications();
    expect(rows.map((r) => r.recipient).sort()).toEqual(["-100999", String(STAFF_CHAT)].sort());
  });

  it("serialises concurrent decisions: exactly one of confirm/decline wins", async () => {
    const booking = await requested();
    const results = await Promise.allSettled([
      transitionBooking(db, { bookingId: booking.id, to: "confirmed", actor: { type: "staff" }, now: NOW }),
      transitionBooking(db, { bookingId: booking.id, to: "declined", actor: { type: "staff" }, now: NOW }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await notifications()).toHaveLength(1);
  });
});
