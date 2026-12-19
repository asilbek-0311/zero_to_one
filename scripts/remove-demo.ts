/**
 * Permanently delete the demo restaurants (SPEC 10): every restaurant with
 * `is_demo = true`, which cascades to its branches, zones, tables and bookings.
 * Unlike `pnpm db:seed`, this does NOT re-create them — it is the one-way
 * cleanup for going live.
 *
 *   pnpm db:remove-demo            # delete
 *   pnpm db:remove-demo --dry-run  # count only, change nothing
 *
 * (= pnpm tsx --env-file=.env scripts/remove-demo.ts [--dry-run])
 *
 * Uses DATABASE_URL. Public listings already hide demo restaurants unless
 * SHOW_DEMO=true, so set SHOW_DEMO=false (or unset it) in production too.
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const db = drizzle(pool, { schema, casing: "snake_case" });
    const demo = await db
      .select({ id: schema.restaurants.id, name: schema.restaurants.name })
      .from(schema.restaurants)
      .where(eq(schema.restaurants.isDemo, true));

    if (demo.length === 0) {
      console.log("No demo restaurants to remove.");
      return;
    }
    console.log(`${dryRun ? "[dry-run] would remove" : "Removing"} ${demo.length} demo restaurant(s):`);
    for (const r of demo) console.log(`  - ${r.name}`);

    if (dryRun) return;
    const deleted = await db
      .delete(schema.restaurants)
      .where(eq(schema.restaurants.isDemo, true))
      .returning({ id: schema.restaurants.id });
    console.log(`Removed ${deleted.length} demo restaurant(s) and their branches, tables and bookings.`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error");
  process.exit(1);
});
