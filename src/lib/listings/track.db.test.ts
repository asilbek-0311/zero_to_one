import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { listingEvents, listings } from "@/db/schema";
import { openTestDb } from "@/lib/auth/test-db";
import { listingStats } from "./stats";
import { recordListingEvent, type ListingAction } from "./track";

const { pool, db } = openTestDb();
const DAY1 = new Date("2026-12-20T10:00:00Z");
const DAY2 = new Date("2026-12-21T10:00:00Z");

const act = (person: string, listingId: string, action: ListingAction, now = DAY1, source: string | null = null) =>
  recordListingEvent(db, "secret", { listingId, action, source, client: { ip: person, userAgent: "phone", language: "ru" } }, now);

beforeEach(async () => {
  await db.execute(sql`TRUNCATE listing_events, listings CASCADE`);
});
afterAll(async () => {
  await pool.end();
});

describe("listing events", () => {
  it("counts a person once per restaurant and day, however often they tap", async () => {
    await Promise.all([1, 2, 3, 4, 5].map(() => act("aziza", "r1", "reveal")));
    const rows = await db.select().from(listingEvents);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ day: "2026-12-20", hits: 5 });
    expect(JSON.stringify(rows)).not.toContain("aziza");
  });

  it("uses the Tashkent day", async () => {
    await act("aziza", "r1", "reveal", new Date("2026-12-20T20:30:00Z"));
    expect((await db.select().from(listingEvents))[0].day).toBe("2026-12-21");
  });

  it("adds up people, actions, restaurants and sources for a period", async () => {
    await act("aziza", "r1", "reveal", DAY1, "instagram");
    await act("aziza", "r1", "call", DAY1, "instagram");
    await act("aziza", "r2", "reveal", DAY1, "instagram");
    await act("bekzod", "r1", "reveal", DAY1);
    await act("bekzod", "r1", "copy", DAY1);
    await act("aziza", "r1", "reveal", DAY2, "instagram");

    await db.insert(listings).values({ id: "r1", name: "Afsona", kind: "restaurant", phoneReliability: "strong", district: "mirobod", address: "Shevchenko 30", lat: 41.3, lon: 69.3, position: 1, isVisible: true });

    const all = await listingStats(db, null);
    expect(all.people).toBe(3); // Aziza on two days, Bekzod on one
    expect(all.totals).toEqual({ reveal: 4, copy: 1, call: 1 });
    expect(all.restaurants).toEqual([
      { listingId: "r1", name: "Afsona", address: "Shevchenko 30", reveal: 3, copy: 1, call: 1 },
      { listingId: "r2", name: null, address: null, reveal: 1, copy: 0, call: 0 },
    ]);
    expect(all.sources).toEqual([
      { source: "instagram", people: 2 },
      { source: null, people: 1 },
    ]);

    const today = await listingStats(db, "2026-12-21");
    expect(today).toMatchObject({ people: 1, totals: { reveal: 1, copy: 0, call: 0 } });
  });

  it("is all zeros before the first visitor", async () => {
    expect(await listingStats(db, null)).toEqual({ people: 0, totals: { reveal: 0, copy: 0, call: 0 }, restaurants: [], sources: [] });
  });
});
