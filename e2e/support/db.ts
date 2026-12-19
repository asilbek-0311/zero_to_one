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

/** The place at this position of the phone list. */
export async function listingAt(position: number): Promise<{ id: string; name: string; phone: string }> {
  const { rows } = await getPool().query<{ id: string; name: string; phone: string }>(
    "select id, name, phone from listings where is_visible and position = $1",
    [position],
  );
  return rows[0];
}

/** Counted phone actions for a listed restaurant: `["call instagram 1", "reveal instagram 1"]`. */
export async function listingActions(listingId: string): Promise<string[]> {
  const { rows } = await getPool().query<{ line: string }>(
    "select concat_ws(' ', action, coalesce(source, '-'), hits) as line from listing_events where listing_id = $1 order by action, source",
    [listingId],
  );
  return rows.map((r) => r.line);
}

/** Visits counted today from this campaign. */
export async function visitsFrom(source: string): Promise<{ pages: number; opened_restaurant: boolean }[]> {
  const { rows } = await getPool().query<{ pages: number; opened_restaurant: boolean }>(
    "select pages, opened_restaurant from site_visits where source = $1",
    [source],
  );
  return rows;
}

export async function closeDb(): Promise<void> {
  await pool?.end();
  pool = undefined;
}

/** Status of the newest booking the given Telegram user created (Mini App drafts are bound to the user). */
export async function latestBookingStatusOfTelegramUser(telegramId: number): Promise<string | null> {
  const { rows } = await getPool().query<{ status: string }>(
    `select b.status from bookings b join users u on u.id = b.created_by_user_id
     where u.telegram_id = $1 order by b.created_at desc limit 1`,
    [telegramId],
  );
  return rows[0]?.status ?? null;
}
