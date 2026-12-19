import { readFileSync } from "node:fs";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listings } from "@/db/schema";
import { openTestDb } from "@/lib/auth/test-db";
import { importListings, prepareListings, type SourcePlace } from "./listings";

const { pool, db } = openTestDb();
const rows = prepareListings(JSON.parse(readFileSync("data/tashkent_restaurants.json", "utf8")) as SourcePlace[]);

beforeAll(async () => {
  await db.execute(sql`TRUNCATE listings CASCADE`);
});
afterAll(async () => {
  await db.execute(sql`TRUNCATE listings CASCADE`);
  await pool.end();
});

describe("importListings", () => {
  it("stores every record with its details", async () => {
    const result = await importListings(db, rows);
    expect(result).toEqual({ total: rows.length, visible: rows.filter((r) => r.isVisible).length });
    const wanted = rows.find((r) => r.isVisible && r.otherPhones?.length && r.osmUrl);
    if (!wanted) throw new Error("no sample");
    const [stored] = await db.select().from(listings).where(eq(listings.id, wanted.id));
    expect(stored).toMatchObject(wanted);
  });

  it("can run again: facts are refreshed, a hidden place stays hidden", async () => {
    const [first, second] = rows;
    await db.update(listings).set({ isVisible: false }).where(eq(listings.id, first.id));
    await db.update(listings).set({ name: "Old name" }).where(eq(listings.id, second.id));
    const result = await importListings(db, rows);
    expect(result.total).toBe(rows.length);
    const stored = await db.select().from(listings);
    expect(stored.find((r) => r.id === first.id)?.isVisible).toBe(false);
    expect(stored.find((r) => r.id === second.id)?.name).toBe(second.name);
  });
});
