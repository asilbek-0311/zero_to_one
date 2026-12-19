import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { openTestDb } from "@/lib/auth/test-db";
import { localDateTime } from "@/lib/time";
import { createBooking, TableTakenError } from "./create";
import { BookingNotReschedulableError, rescheduleBooking } from "./reschedule";
import {
  BookingInPastError,
  BookingNotRemindableError,
  NoGuestTelegramError,
  REMINDER_COOLDOWN_MS,
  ReminderRecentlySentError,
  sendManualReminder,
} from "./send-reminder";

const { pool, db } = openTestDb();

const START = localDateTime("2027-04-10", "19:00");
const NOW = new Date(START.getTime() - 24 * 3600_000);

let branchId: string;
let tableA: string;
let guestWithTelegram: string;
let guestWithoutTelegram: string;
let staffUserId: string;

beforeAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Staff Kitchen", slug: "staff-kitchen" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({ restaurantId: restaurant.id, name: "Centre", slug: "staff-centre", city: "tashkent", addressUz: "Chilonzor 1" })
    .returning();
  branchId = branch.id;
  const [t] = await db.insert(schema.diningTables).values({ branchId, label: "1", seatsMin: 1, seatsMax: 4 }).returning();
  tableA = t.id;
  const [guestUser, staffUser] = await db
    .insert(schema.users)
    .values([
      { name: "Guest", telegramId: 888001, locale: "uz", phone: "+998901239901" },
      { name: "Host", telegramId: 888002, locale: "ru", phone: "+998901239902" },
    ])
    .returning();
  staffUserId = staffUser.id;
  const [g1, g2] = await db
    .insert(schema.guests)
    .values([
      { restaurantId: restaurant.id, branchId, userId: guestUser.id, name: "Guest", phone: "+998901239901" },
      { restaurantId: restaurant.id, branchId, name: "Phone", phone: "+998901239903" },
    ])
    .returning();
  guestWithTelegram = g1.id;
  guestWithoutTelegram = g2.id;
});

beforeEach(async () => {
  await db.delete(schema.notifications);
  await db.delete(schema.bookings).where(eq(schema.bookings.branchId, branchId));
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users, notifications CASCADE`);
  await pool.end();
});

describe("rescheduleBooking", () => {
  it("moves a confirmed booking to a new time, resets reminderSentAt, and logs an event", async () => {
    const b = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "web",
      now: NOW,
    });
    await db.update(schema.bookings).set({ reminderSentAt: NOW }).where(eq(schema.bookings.id, b.id));

    const newStart = localDateTime("2027-04-10", "20:00");
    const updated = await rescheduleBooking(db, { bookingId: b.id, startsAt: newStart, actorUserId: staffUserId });
    expect(updated.startsAt.getTime()).toBe(newStart.getTime());
    expect(updated.endsAt.getTime() - updated.startsAt.getTime()).toBe(b.endsAt.getTime() - b.startsAt.getTime());
    expect(updated.reminderSentAt).toBeNull();

    const [ev] = await db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.type, "time_changed"));
    expect(ev).toMatchObject({ bookingId: b.id, actorUserId: staffUserId });

    const [n] = await db.select().from(schema.notifications);
    expect(n).toMatchObject({ channel: "telegram", recipient: "888001", status: "queued" });
    expect(n.payload).toMatchObject({
      kind: "booking_rescheduled",
      locale: "uz",
      data: { bookingId: b.id, startsAt: newStart.toISOString(), previousStartsAt: START.toISOString() },
    });
  });

  it("queues no guest message when the guest has no Telegram", async () => {
    const b = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithoutTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "phone",
      now: NOW,
    });
    await rescheduleBooking(db, { bookingId: b.id, startsAt: localDateTime("2027-04-10", "20:00") });
    expect(await db.select().from(schema.notifications)).toHaveLength(0);
  });

  it("throws TableTakenError when the new time overlaps another booking on the same table", async () => {
    const first = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: localDateTime("2027-04-10", "16:00"),
      status: "confirmed",
      source: "phone",
      now: NOW,
    });
    await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithoutTelegram,
      partySize: 2,
      startsAt: localDateTime("2027-04-10", "19:00"),
      status: "confirmed",
      source: "phone",
      now: NOW,
    });

    await expect(
      rescheduleBooking(db, { bookingId: first.id, startsAt: localDateTime("2027-04-10", "18:30"), actorUserId: staffUserId }),
    ).rejects.toThrow(TableTakenError);
  });

  it("refuses to reschedule a seated booking", async () => {
    const seated = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: START,
      status: "seated",
      source: "walk_in",
      now: NOW,
    });
    await expect(
      rescheduleBooking(db, { bookingId: seated.id, startsAt: localDateTime("2027-04-10", "20:00") }),
    ).rejects.toThrow(BookingNotReschedulableError);
  });
});

describe("sendManualReminder", () => {
  it("queues a Telegram reminder, sets reminderSentAt, and logs an audit event", async () => {
    const b = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "web",
      now: NOW,
    });
    const res = await sendManualReminder(db, { bookingId: b.id, actorUserId: staffUserId, now: NOW });
    expect(res.notificationId).toBeTruthy();

    const [n] = await db.select().from(schema.notifications);
    expect(n).toMatchObject({ channel: "telegram", recipient: "888001", status: "queued" });
    expect(n.payload).toMatchObject({ kind: "booking_reminder", locale: "uz", data: { bookingId: b.id, tableLabel: "1" } });

    const [row] = await db.select().from(schema.bookings).where(eq(schema.bookings.id, b.id));
    expect(row.reminderSentAt?.getTime()).toBe(NOW.getTime());
    const [ev] = await db.select().from(schema.bookingEvents).where(eq(schema.bookingEvents.type, "reminder_queued"));
    expect(ev).toMatchObject({ bookingId: b.id, actorUserId: staffUserId, meta: { by: "staff" } });
  });

  it("rejects guests without Telegram and non-confirmed bookings", async () => {
    const phoneOnly = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithoutTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "phone",
      now: NOW,
    });
    await expect(sendManualReminder(db, { bookingId: phoneOnly.id, now: NOW })).rejects.toThrow(NoGuestTelegramError);

    const requested = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: localDateTime("2027-04-11", "19:00"),
      status: "requested",
      source: "web",
      now: NOW,
    });
    await expect(sendManualReminder(db, { bookingId: requested.id, now: NOW })).rejects.toThrow(BookingNotRemindableError);
  });

  it("refuses a second reminder within 10 minutes, allows one after", async () => {
    const b = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "web",
      now: NOW,
    });
    await sendManualReminder(db, { bookingId: b.id, now: NOW });
    const soon = new Date(NOW.getTime() + 60_000);
    await expect(sendManualReminder(db, { bookingId: b.id, now: soon })).rejects.toThrow(ReminderRecentlySentError);
    expect(await db.select().from(schema.notifications)).toHaveLength(1);

    const later = new Date(NOW.getTime() + REMINDER_COOLDOWN_MS + 1);
    await sendManualReminder(db, { bookingId: b.id, now: later });
    expect(await db.select().from(schema.notifications)).toHaveLength(2);
  });

  it("refuses reminders for bookings that already started", async () => {
    const b = await createBooking(db, {
      branchId,
      tableId: tableA,
      guestId: guestWithTelegram,
      partySize: 2,
      startsAt: START,
      status: "confirmed",
      source: "web",
      now: NOW,
    });
    const afterStart = new Date(START.getTime() + 60_000);
    await expect(sendManualReminder(db, { bookingId: b.id, now: afterStart })).rejects.toThrow(BookingInPastError);
  });
});
