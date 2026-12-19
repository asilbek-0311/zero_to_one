import { and, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { memberships, siteVisits } from "@/db/schema";
import { visitorMark } from "@/lib/listings/track";
import { toLocalDate } from "@/lib/time";

type Database = NodePgDatabase<typeof schema>;
type Client = Parameters<typeof visitorMark>[2];

/** People who work on Joyband or at a restaurant: their visits and bookings are not guest numbers. */
export async function isTeam(db: Pick<Database, "select">, user: { id: string; isPlatformAdmin: boolean } | null): Promise<boolean> {
  if (!user) return false;
  if (user.isPlatformAdmin) return true;
  const rows = await db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.userId, user.id), eq(memberships.status, "active")))
    .limit(1);
  return rows.length > 0;
}

/** Count a page they stayed on. One row per person and day; the first known source of the day stays. */
export async function recordVisit(
  db: Pick<Database, "insert">,
  secret: string,
  visit: { source: string | null; openedRestaurant: boolean; client: Client },
  now: Date = new Date(),
): Promise<void> {
  const day = toLocalDate(now);
  await db
    .insert(siteVisits)
    .values({ day, visitor: visitorMark(secret, day, visit.client), source: visit.source, openedRestaurant: visit.openedRestaurant })
    .onConflictDoUpdate({
      target: [siteVisits.day, siteVisits.visitor],
      set: {
        pages: sql`${siteVisits.pages} + 1`,
        openedRestaurant: sql`${siteVisits.openedRestaurant} OR excluded.opened_restaurant`,
        source: sql`coalesce(${siteVisits.source}, excluded.source)`,
        updatedAt: now,
      },
    });
}

/** Someone from the team signed in: take back what this browser added today before that. */
export async function forgetVisit(db: Pick<Database, "delete">, secret: string, client: Client, now: Date = new Date()): Promise<void> {
  const day = toLocalDate(now);
  await db.delete(siteVisits).where(and(eq(siteVisits.day, day), eq(siteVisits.visitor, visitorMark(secret, day, client))));
}
