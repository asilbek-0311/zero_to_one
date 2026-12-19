import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { branches } from "@/db/schema";
import type * as schema from "@/db/schema";
import { moodTag, type Mood } from "@/lib/restaurants/moods";

type Db = NodePgDatabase<typeof schema>;

/**
 * Add or remove a mood's tag on one branch in a single UPDATE (no read-then-
 * write), so quick taps on several chips never lose each other's change.
 * Turning an occasion off also drops its perk. Returns the branch slug, or
 * null when the branch does not exist.
 */
export async function applyMoodTag(db: Db, branchId: string, mood: Mood, on: boolean): Promise<string | null> {
  const { column, value } = moodTag(mood);
  const col = column === "features" ? branches.features : branches.occasions;
  const next = on
    ? sql`case when ${value} = any(${col}) then ${col} else array_append(${col}, ${value}::text) end`
    : sql`array_remove(${col}, ${value}::text)`;
  const rows = await db
    .update(branches)
    .set({
      [column]: next,
      ...(column === "occasions" && !on ? { perks: sql`${branches.perks} - ${value}::text` } : {}),
    })
    .where(eq(branches.id, branchId))
    .returning({ slug: branches.slug });
  return rows[0]?.slug ?? null;
}
