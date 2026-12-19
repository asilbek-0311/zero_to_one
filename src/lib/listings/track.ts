import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { listingEvents } from "@/db/schema";
import { toLocalDate } from "@/lib/time";

export const LISTING_ACTIONS = ["reveal", "copy", "call"] as const;
export type ListingAction = (typeof LISTING_ACTIONS)[number];

/** Crawlers, link previews and scripts: they get an answer but are not people. */
const ROBOT = /bot|crawl|spider|slurp|preview|headless|curl|wget|python|axios|node-fetch|facebookexternalhit/i;

export function isRobot(userAgent: string | null): boolean {
  return !userAgent || ROBOT.test(userAgent);
}

/**
 * An anonymous mark for "the same person today". Keyed with the server secret
 * and the day, so it cannot be turned back into an IP address and does not
 * follow anyone to the next day.
 */
export function visitorMark(secret: string, day: string, client: { ip: string; userAgent: string; language: string }): string {
  return createHmac("sha256", secret)
    .update([day, client.ip, client.userAgent, client.language].join("\n"), "utf8")
    .digest("hex")
    .slice(0, 32);
}

const SOURCE = /^[a-z0-9-]{1,32}$/;

/** A short campaign label ("instagram"), or null for anything else. */
export function cleanSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const source = value.trim().toLowerCase();
  return SOURCE.test(source) ? source : null;
}

export interface ListingEventInput {
  listingId: string;
  action: ListingAction;
  source: string | null;
  client: { ip: string; userAgent: string; language: string };
}

/** Count one action. The database keeps one row per person, restaurant, action and day. */
export async function recordListingEvent(
  db: Pick<NodePgDatabase<typeof schema>, "insert">,
  secret: string,
  event: ListingEventInput,
  now: Date = new Date(),
): Promise<void> {
  const day = toLocalDate(now);
  await db
    .insert(listingEvents)
    .values({ listingId: event.listingId, action: event.action, day, visitor: visitorMark(secret, day, event.client), source: event.source })
    .onConflictDoUpdate({
      target: [listingEvents.day, listingEvents.visitor, listingEvents.listingId, listingEvents.action],
      set: { hits: sql`${listingEvents.hits} + 1`, updatedAt: now },
    });
}
