import { and, count, countDistinct, desc, eq, gte, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { listingEvents, listings } from "@/db/schema";
import { toLocalDate } from "@/lib/time";
import type { ListingAction } from "./track";

/** The Tashkent day `days` before today; 0 is today. */
export function daysAgo(days: number, now: Date = new Date()): string {
  return toLocalDate(new Date(now.getTime() - days * 86_400_000));
}

type Database = Pick<NodePgDatabase<typeof schema>, "select">;

export type ActionCounts = Record<ListingAction, number>;

export interface ListingStats {
  /** People who asked for at least one number. The same person counts again on another day. */
  people: number;
  /** One per person, restaurant and day. */
  totals: ActionCounts;
  restaurants: (ActionCounts & { listingId: string; name: string | null; address: string | null })[];
  sources: { source: string | null; people: number }[];
}

const of = (action: ListingAction) => sql<number>`count(*) filter (where ${listingEvents.action} = ${action})`.mapWith(Number);
const counts = { reveal: of("reveal"), copy: of("copy"), call: of("call") };

/** Numbers for /platform/interest. `since` is a Tashkent day (YYYY-MM-DD); null means from the start. */
export async function listingStats(db: Database, since: string | null, limit = 100): Promise<ListingStats> {
  const period = since ? gte(listingEvents.day, since) : undefined;
  const asked = sql`${listingEvents.action} = 'reveal'`;
  const [[totals], [who], restaurants, sources] = await Promise.all([
    db.select(counts).from(listingEvents).where(period),
    db.select({ people: countDistinct(listingEvents.visitor) }).from(listingEvents).where(and(period, asked)),
    db
      .select({ listingId: listingEvents.listingId, name: listings.name, address: listings.address, ...counts })
      .from(listingEvents)
      .leftJoin(listings, eq(listings.id, listingEvents.listingId))
      .where(period)
      .groupBy(listingEvents.listingId, listings.id)
      .orderBy(desc(counts.reveal), desc(counts.call), desc(count()), listingEvents.listingId)
      .limit(limit),
    db
      .select({ source: listingEvents.source, people: countDistinct(listingEvents.visitor) })
      .from(listingEvents)
      .where(and(period, asked))
      .groupBy(listingEvents.source)
      .orderBy(desc(countDistinct(listingEvents.visitor))),
  ]);
  return { people: who.people, totals, restaurants, sources };
}
