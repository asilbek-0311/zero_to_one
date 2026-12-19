import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { bookingEvents, bookings, branches, guests, memberships, restaurants, siteVisits, users } from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { openTestDb } from "@/lib/auth/test-db";
import { platformStats } from "./stats";

const { pool, db } = openTestDb();
const NOW = new Date("2026-12-20T09:00:00Z"); // 14:00 in Tashkent
const minutesAgo = (n: number) => new Date(NOW.getTime() - n * 60_000);

let place: { id: string; restaurantId: string };
let demo: typeof place;

async function addPlace(slug: string, isDemo = false) {
  const [restaurant] = await db.insert(restaurants).values({ name: slug, slug, status: "published", isDemo }).returning();
  const [branch] = await db
    .insert(branches)
    .values({ restaurantId: restaurant.id, name: slug, slug, city: "tashkent", district: "mirobod", status: "published" })
    .returning();
  return { id: branch.id, restaurantId: restaurant.id };
}

async function addUser(name: string, isPlatformAdmin = false) {
  const [user] = await db.insert(users).values({ name, isPlatformAdmin }).returning();
  return user.id;
}

interface Extra {
  at?: typeof place;
  createdAt?: Date;
  source?: (typeof bookings.$inferInsert)["source"];
  cameFrom?: string;
  createdByUserId?: string;
  partySize?: number;
}

/** A booking by `who` (a user id). Different tables are not needed: no table, no clash. */
async function book(who: string | null, status: BookingStatus, { at = place, createdAt = minutesAgo(30), ...extra }: Extra = {}) {
  let guestId: string | null = null;
  if (who) {
    const [guest] = await db.insert(guests).values({ restaurantId: at.restaurantId, userId: who, name: "Guest" }).returning();
    guestId = guest.id;
  }
  const startsAt = new Date(NOW.getTime() + 3 * 3_600_000);
  const [booking] = await db
    .insert(bookings)
    .values({
      branchId: at.id,
      guestId,
      partySize: 2,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 7_200_000),
      blockedUntil: new Date(startsAt.getTime() + 7_800_000),
      status,
      source: "web",
      expiresAt: status === "pending" ? NOW : null,
      createdAt,
      ...extra,
    })
    .returning();
  return booking;
}

const moved = (bookingId: string, fromStatus: BookingStatus, toStatus: BookingStatus, createdAt: Date) =>
  db.insert(bookingEvents).values({ bookingId, type: "status_changed", fromStatus, toStatus, createdAt });

beforeEach(async () => {
  await db.execute(sql`TRUNCATE site_visits, users, restaurants CASCADE`);
  place = await addPlace("afsona");
  demo = await addPlace("bahor", true);
});
afterAll(async () => {
  await db.execute(sql`TRUNCATE site_visits, users, restaurants CASCADE`);
  await pool.end();
});

describe("platformStats", () => {
  it("is all zeros, not an error, before the first guest", async () => {
    const stats = await platformStats(db, null, NOW);
    expect(stats).toMatchObject({
      onlineNow: 0, visitors: 0, pages: 0, bookings: 0, confirmed: 0, came: 0, guests: 0, seats: 0,
      answerMinutes: null, sources: [], recent: [], visitsSince: null, lastActivity: null,
      catalog: { restaurants: 1, districts: 1 }, excluded: { team: 0, demo: 0 },
    });
    expect(stats.days).toHaveLength(7);
  });

  it("counts only bookings that guests confirmed online at real restaurants", async () => {
    const aziza = await addUser("Aziza");
    const admin = await addUser("Admin", true);
    const host = await addUser("Host");
    await db.insert(memberships).values({ userId: host, restaurantId: place.restaurantId, role: "host", status: "active" });

    await book(aziza, "requested", { cameFrom: "instagram" });
    await book(aziza, "completed", { at: await addPlace("caravan"), partySize: 4 });
    // None of these may count.
    await book(null, "pending");
    await book(null, "expired");
    await book(aziza, "confirmed", { at: demo });
    await book(admin, "confirmed");
    await book(host, "confirmed");
    await book(null, "confirmed", { source: "walk_in" });
    await book(await addUser("Phone caller"), "confirmed", { source: "phone", createdByUserId: host });
    await book(await addUser("Friend"), "confirmed", { createdByUserId: admin });

    const stats = await platformStats(db, null, NOW);
    expect(stats).toMatchObject({ bookings: 2, confirmed: 1, came: 1, guests: 1, seats: 4, bookedRestaurants: 2 });
    expect(stats.excluded).toEqual({ team: 3, demo: 1 });
    expect(stats.recent.map((r) => r.status).toSorted()).toEqual(["completed", "requested"]);
    expect(JSON.stringify(stats)).not.toContain("Aziza");
  });

  it("remembers a yes that was cancelled later, and measures the answer from the request", async () => {
    const first = await book(await addUser("A"), "cancelled", { createdAt: minutesAgo(60) });
    await moved(first.id, "pending", "requested", minutesAgo(50));
    await moved(first.id, "requested", "confirmed", minutesAgo(46));
    await moved(first.id, "confirmed", "cancelled", minutesAgo(10));
    const second = await book(await addUser("B"), "declined");
    await moved(second.id, "pending", "requested", minutesAgo(20));
    await moved(second.id, "requested", "declined", minutesAgo(12));

    const stats = await platformStats(db, null, NOW);
    expect(stats).toMatchObject({ bookings: 2, confirmed: 1, came: 0 });
    expect(stats.answerMinutes).toBeCloseTo(6);
  });

  it("joins visits and bookings by day and source, within the period", async () => {
    await db.insert(siteVisits).values([
      { day: "2026-12-20", visitor: "a", source: "instagram", pages: 4, openedRestaurant: true, updatedAt: minutesAgo(1) },
      { day: "2026-12-20", visitor: "b", pages: 1, updatedAt: minutesAgo(90) },
      { day: "2026-12-19", visitor: "c", source: "instagram", pages: 2, updatedAt: minutesAgo(1500) },
    ]);
    await book(await addUser("A"), "requested", { cameFrom: "instagram", createdAt: minutesAgo(2) });
    await book(await addUser("B"), "requested", { createdAt: new Date("2026-12-19T18:59:00Z") }); // 23:59 on the 19th in Tashkent

    const all = await platformStats(db, null, NOW);
    expect(all).toMatchObject({ onlineNow: 1, visitors: 3, pages: 7, openedRestaurant: 1, bookings: 2, visitsSince: "2026-12-19" });
    expect(all.days.slice(-2)).toEqual([
      { day: "2026-12-19", visitors: 1, bookings: 1 },
      { day: "2026-12-20", visitors: 2, bookings: 1 },
    ]);
    expect(all.sources).toEqual([
      { source: "instagram", visitors: 2, bookings: 1 },
      { source: null, visitors: 1, bookings: 1 },
    ]);
    expect(all.lastActivity).toEqual(minutesAgo(1));

    const today = await platformStats(db, "2026-12-20", NOW);
    expect(today).toMatchObject({ visitors: 2, pages: 5, bookings: 1, guests: 1 });
    expect(today.days.at(-2)).toEqual({ day: "2026-12-19", visitors: 1, bookings: 1 }); // the chart still shows the week
  });
});
