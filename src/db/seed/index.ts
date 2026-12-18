import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { seedBookings } from "./bookings";
import { SEED_RESTAURANTS } from "./data";
import { replaceDemoStructure } from "./structure";

/**
 * Demo data seed. Idempotent: replaces every restaurant with is_demo = true
 * and leaves all other data alone. Run with `pnpm db:seed`.
 *
 * Not importing `@/db/client` on purpose: it imports "server-only", which
 * throws outside the Next.js bundler.
 */
async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const pool = new Pool({ connectionString, max: 2 });
  try {
    const db = drizzle(pool, { schema, casing: "snake_case" });
    const { branches, counts } = await replaceDemoStructure(db, SEED_RESTAURANTS);
    const bookingCounts = await seedBookings(db, branches);

    console.log(
      [
        `removed demo restaurants: ${counts.deletedRestaurants}`,
        `restaurants: ${counts.restaurants}`,
        `branches: ${counts.branches}`,
        `zones: ${counts.zones}`,
        `tables: ${counts.tables}`,
        `guests: ${bookingCounts.guests}`,
        `bookings: ${bookingCounts.bookings} (skipped ${bookingCounts.skipped})`,
      ].join("\n"),
    );
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
});
