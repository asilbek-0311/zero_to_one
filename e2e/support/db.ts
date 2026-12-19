import { Pool } from "pg";
import { loadDotEnv } from "./dotenv";
import { requireE2eDatabaseUrl } from "./env";

loadDotEnv();

let pool: Pool | undefined;

/** Read-only helper for assertions; one small pool per worker, on the E2E database only. */
function getPool(): Pool {
  pool ??= new Pool({ connectionString: requireE2eDatabaseUrl(), max: 2 });
  return pool;
}

export async function bookingStatus(bookingId: string): Promise<string | null> {
  const { rows } = await getPool().query<{ status: string }>("select status from bookings where id = $1", [bookingId]);
  return rows[0]?.status ?? null;
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
}
