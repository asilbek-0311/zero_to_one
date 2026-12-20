import { drizzle } from "drizzle-orm/node-postgres";
import { eq, sql } from "drizzle-orm";
import { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { addBranchTags, applyMoodTag } from "./mood-tags";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("TEST_DATABASE_URL is not set");
// This suite TRUNCATEs tables: never let it touch the app database.
const endpoint = (u?: string) => (u ? new URL(u).hostname.replace("-pooler", "") : undefined);
if ([process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED].some((u) => endpoint(u) === endpoint(url))) {
  throw new Error("TEST_DATABASE_URL points at the app database; refusing to run destructive tests");
}

const pool = new Pool({ connectionString: url, max: 10 });
const db = drizzle(pool, { schema, casing: "snake_case" });
let branchId: string;

const read = async () => {
  const [row] = await db
    .select({ features: schema.branches.features, occasions: schema.branches.occasions, perks: schema.branches.perks })
    .from(schema.branches)
    .where(eq(schema.branches.id, branchId));
  return row;
};

beforeEach(async () => {
  await db.execute(sql`TRUNCATE restaurants CASCADE`);
  const [restaurant] = await db.insert(schema.restaurants).values({ name: "Mood Cafe", slug: "mood-cafe" }).returning();
  const [branch] = await db
    .insert(schema.branches)
    .values({
      restaurantId: restaurant.id,
      name: "Mood Cafe",
      slug: "mood-cafe-centre",
      city: "tashkent",
      features: ["wifi"],
      occasions: ["birthday", "date-night"],
      perks: { "date-night": "Candles", birthday: "Cake" },
    })
    .returning();
  branchId = branch.id;
});

afterAll(async () => {
  await pool.end();
});

describe("applyMoodTag", () => {
  it("adds a feature mood once, keeping other features", async () => {
    expect(await applyMoodTag(db, branchId, "live-music", true)).toBe("mood-cafe-centre");
    await applyMoodTag(db, branchId, "live-music", true);
    expect((await read()).features).toEqual(["wifi", "live-music"]);
  });

  it("removes an occasion mood and its perk, leaving the rest", async () => {
    await applyMoodTag(db, branchId, "date-night", false);
    const row = await read();
    expect(row.occasions).toEqual(["birthday"]);
    expect(row.perks).toEqual({ birthday: "Cake" });
  });

  it("keeps every change when many toggles run at once", async () => {
    await Promise.all([
      applyMoodTag(db, branchId, "live-music", true),
      applyMoodTag(db, branchId, "hookah", true),
      applyMoodTag(db, branchId, "terrace", true),
      applyMoodTag(db, branchId, "family", true),
      applyMoodTag(db, branchId, "business", true),
    ]);
    const row = await read();
    expect(row.features.toSorted()).toEqual(["hookah", "live-music", "terrace", "wifi"]);
    expect(row.occasions.toSorted()).toEqual(["birthday", "business", "date-night", "family"]);
  });

  it("returns null for an unknown branch", async () => {
    expect(await applyMoodTag(db, "00000000-0000-4000-8000-000000000000", "hookah", true)).toBeNull();
  });
});

describe("addBranchTags", () => {
  it("appends only missing values, keeping existing ones and their order", async () => {
    const tags = { features: ["terrace", "wifi", "halal"], occasions: ["family", "birthday"] };
    expect(await addBranchTags(db, branchId, tags)).toBe("mood-cafe-centre");
    const row = await read();
    expect(row.features).toEqual(["wifi", "terrace", "halal"]);
    expect(row.occasions).toEqual(["birthday", "date-night", "family"]);
    expect(row.perks).toEqual({ "date-night": "Candles", birthday: "Cake" });
  });

  it("changes nothing when run again", async () => {
    const tags = { features: ["terrace"], occasions: ["family"] };
    await addBranchTags(db, branchId, tags);
    await addBranchTags(db, branchId, tags);
    const row = await read();
    expect(row.features).toEqual(["wifi", "terrace"]);
    expect(row.occasions).toEqual(["birthday", "date-night", "family"]);
  });

  it("accepts empty lists", async () => {
    await addBranchTags(db, branchId, { features: [], occasions: [] });
    expect((await read()).features).toEqual(["wifi"]);
  });

  it("returns null for an unknown branch", async () => {
    expect(await addBranchTags(db, "00000000-0000-4000-8000-000000000000", { features: ["wifi"], occasions: [] })).toBeNull();
  });
});
