import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";

/**
 * Connection for auth *.db.test.ts files (Neon "test" branch). Same guard as
 * src/lib/bookings/create.db.test.ts: these suites TRUNCATE tables, so refuse
 * to run against the app database.
 */
export function openTestDb() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  const endpoint = (u?: string) => (u ? new URL(u).hostname.replace("-pooler", "") : undefined);
  if ([process.env.DATABASE_URL, process.env.DATABASE_URL_UNPOOLED].some((u) => endpoint(u) === endpoint(url))) {
    throw new Error("TEST_DATABASE_URL points at the app database; refusing to run destructive tests");
  }
  const pool = new Pool({ connectionString: url, max: 10 });
  return { pool, db: drizzle(pool, { schema, casing: "snake_case" }) };
}
