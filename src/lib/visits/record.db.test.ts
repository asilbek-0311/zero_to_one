import { sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { memberships, restaurants, siteVisits, users } from "@/db/schema";
import { openTestDb } from "@/lib/auth/test-db";
import { forgetVisit, isTeam, recordVisit } from "./record";

const { pool, db } = openTestDb();
const NOON = new Date("2026-12-20T07:00:00Z");
const client = (ip: string) => ({ ip, userAgent: "phone", language: "ru" });
const visit = (ip: string, over: { source?: string | null; openedRestaurant?: boolean } = {}, now = NOON) =>
  recordVisit(db, "secret", { source: null, openedRestaurant: false, ...over, client: client(ip) }, now);

beforeEach(async () => {
  await db.execute(sql`TRUNCATE site_visits, users, restaurants CASCADE`);
});
afterAll(async () => {
  await pool.end();
});

describe("recordVisit", () => {
  it("keeps one row per person and day, with what they did all day", async () => {
    await visit("aziza");
    await visit("aziza", { openedRestaurant: true, source: "instagram" });
    await visit("aziza", { source: "telegram" });
    const rows = await db.select().from(siteVisits);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ day: "2026-12-20", pages: 3, openedRestaurant: true, source: "instagram" });
    expect(JSON.stringify(rows)).not.toContain("aziza");
  });

  it("counts other people and other days apart", async () => {
    await visit("aziza");
    await visit("bekzod");
    await visit("aziza", {}, new Date("2026-12-20T20:30:00Z")); // already the 21st in Tashkent
    expect(await db.$count(siteVisits)).toBe(3);
  });

  it("takes back today's visit when someone from the team signs in", async () => {
    await visit("aziza");
    await visit("bekzod");
    await forgetVisit(db, "secret", client("aziza"), NOON);
    expect(await db.$count(siteVisits)).toBe(1);
  });
});

describe("isTeam", () => {
  it("knows platform admins and active restaurant staff, not guests", async () => {
    const [admin, host, left, guest] = await db
      .insert(users)
      .values([{ name: "Admin", isPlatformAdmin: true }, { name: "Host" }, { name: "Left" }, { name: "Guest" }])
      .returning();
    const [place] = await db.insert(restaurants).values({ name: "Afsona", slug: "afsona" }).returning();
    await db.insert(memberships).values([
      { userId: host.id, restaurantId: place.id, role: "host", status: "active" },
      { userId: left.id, restaurantId: place.id, role: "host", status: "disabled" },
    ]);
    expect(await Promise.all([admin, host, left, guest, null].map((u) => isTeam(db, u)))).toEqual([true, true, false, false, false]);
  });
});
