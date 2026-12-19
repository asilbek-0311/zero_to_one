/**
 * Dev only: sign in to /admin without Telegram.
 *
 *   pnpm tsx --env-file=.env scripts/dev-admin-session.ts
 *
 * Creates (or reuses) a "Demo Owner" user with no Telegram id, gives it an
 * active owner membership on the demo restaurant "Oltin Dasturxon"
 * (run `pnpm db:seed` first), opens a 30-day session and prints ONLY the
 * session cookie value. Set it in the browser as `jb_session` on localhost.
 *
 * Refuses to run with NODE_ENV=production. Uses DATABASE_URL and nothing else.
 */
import { and, eq, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "@/db/schema";
import { memberships, restaurants, users } from "@/db/schema";
import { createSessionRecord } from "@/lib/auth/session-store";

const DEMO_RESTAURANT_SLUG = "oltin-dasturxon";
const DEMO_USER_NAME = "Demo Owner";

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("dev-admin-session refuses to run with NODE_ENV=production");
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  const pool = new Pool({ connectionString, max: 1 });
  try {
    const db = drizzle(pool, { schema, casing: "snake_case" });

    const [restaurant] = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.slug, DEMO_RESTAURANT_SLUG))
      .limit(1);
    if (!restaurant) throw new Error(`Restaurant "${DEMO_RESTAURANT_SLUG}" not found. Run pnpm db:seed first.`);

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.name, DEMO_USER_NAME), isNull(users.telegramId), isNull(users.phone)))
      .limit(1);
    const userId =
      existing?.id ??
      (await db.insert(users).values({ name: DEMO_USER_NAME, locale: "uz" }).returning({ id: users.id }))[0].id;

    const [membership] = await db
      .select({ id: memberships.id })
      .from(memberships)
      .where(and(eq(memberships.userId, userId), eq(memberships.restaurantId, restaurant.id)))
      .limit(1);
    if (membership) {
      await db
        .update(memberships)
        .set({ role: "owner", status: "active", branchIds: [] })
        .where(eq(memberships.id, membership.id));
    } else {
      await db
        .insert(memberships)
        .values({ userId, restaurantId: restaurant.id, role: "owner", status: "active", branchIds: [] });
    }

    const { token } = await createSessionRecord(db, userId);
    process.stdout.write(`${token}\n`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
