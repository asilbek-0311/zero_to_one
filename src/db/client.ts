import "server-only";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * The only place that knows how we connect to Postgres.
 *
 * Plain node-postgres over the pooled URL works the same against Neon today and
 * against a self-hosted Postgres in Uzbekistan later (SPEC 13): moving is a
 * change of DATABASE_URL, not code.
 */
export type Db = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new Pool({ connectionString, max: 5, idleTimeoutMillis: 10_000 });
}

const globalForDb = globalThis as unknown as { __joybandPool?: Pool };

// Reuse one pool across hot reloads in dev and across invocations on Fluid compute.
const pool = globalForDb.__joybandPool ?? createPool();
if (process.env.NODE_ENV !== "production") globalForDb.__joybandPool = pool;

export const db: Db = drizzle(pool, { schema, casing: "snake_case" });
