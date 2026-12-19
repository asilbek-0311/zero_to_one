/**
 * Put every restaurant from data/tashkent_restaurants.json into the `listings`
 * table of DATABASE_URL. Safe to run again: see `importListings`.
 *
 *   pnpm listings:import                               (the database in .env)
 *   pnpm exec tsx --env-file=<file> scripts/import-listings.ts
 */
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { importListings, prepareListings, type SourcePlace } from "../src/db/seed/listings";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const rows = prepareListings(JSON.parse(readFileSync("data/tashkent_restaurants.json", "utf8")) as SourcePlace[]);
  const pool = new Pool({ connectionString, max: 1 });
  try {
    const { total, visible } = await importListings(drizzle(pool, { schema, casing: "snake_case" }), rows);
    console.log(`listings: ${total} in the database, ${visible} on the website`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
