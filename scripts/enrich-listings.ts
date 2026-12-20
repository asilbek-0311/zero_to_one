/**
 * Fill mood tags on promoted places from their open-data listing:
 * terrace, wifi and halal from `listings.details`, birthday + family for
 * banquet halls (rules in src/lib/listings/enrich.ts). Only adds tags; never
 * removes or overwrites what the team set in /platform/moods. Safe to repeat.
 *
 * Also prints places that allow smoking, as hookah leads for the team to call:
 * those are not tagged automatically.
 *
 *   pnpm listings:enrich           # dry run: show what would change
 *   pnpm listings:enrich --apply   # write
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { deriveTags, isEmpty, isHookahCandidate, missingTags, type DerivedTags } from "../src/lib/listings/enrich";
import { addBranchTags } from "../src/lib/platform/mood-tags";

interface Change {
  branchId: string;
  name: string;
  tags: DerivedTags;
}

function count(changes: readonly Change[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const { tags } of changes) {
    for (const tag of [...tags.features, ...tags.occasions]) totals.set(tag, (totals.get(tag) ?? 0) + 1);
  }
  return totals;
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const db = drizzle(pool, { schema, casing: "snake_case" });
    const rows = await db
      .select({
        branchId: schema.branches.id,
        name: schema.branches.name,
        features: schema.branches.features,
        occasions: schema.branches.occasions,
        kind: schema.listings.kind,
        details: schema.listings.details,
      })
      .from(schema.branches)
      .innerJoin(schema.listings, eq(schema.listings.id, schema.branches.listingId))
      .where(eq(schema.branches.status, "published"));

    const changes: Change[] = rows
      .map((r) => ({ branchId: r.branchId, name: r.name, tags: missingTags(r, deriveTags(r)) }))
      .filter((c) => !isEmpty(c.tags));
    const hookahLeads = rows.filter((r) => isHookahCandidate(r) && !r.features.includes("hookah")).map((r) => r.name);

    console.log(`Checked ${rows.length} published places linked to open data; ${changes.length} get new tags.`);
    for (const [tag, n] of [...count(changes)].sort((a, b) => b[1] - a[1])) console.log(`  + ${tag}: ${n}`);
    console.log(`Hookah leads (allow smoking, not tagged; call to check): ${hookahLeads.length}`);
    for (const name of hookahLeads) console.log(`  ? ${name}`);

    if (!apply) {
      console.log("\nDry run. Sample:");
      for (const c of changes.slice(0, 15)) console.log(`  - ${c.name}: ${[...c.tags.features, ...c.tags.occasions].join(", ")}`);
      console.log("Run with --apply to write.");
      return;
    }

    let updated = 0;
    for (const c of changes) {
      if (await addBranchTags(db, c.branchId, c.tags)) updated += 1;
    }
    console.log(`Updated ${updated} places.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
