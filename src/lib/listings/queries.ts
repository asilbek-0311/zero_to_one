import "server-only";
import { and, asc, eq, isNotNull, isNull, ne, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { branches, listings } from "@/db/schema";
import { RESTAURANTS_TAG } from "@/lib/restaurants/queries";
import { searchTextOf } from "./search";
import type { SearchableListing } from "./types";

/** `revalidateTag(LISTINGS_TAG)` after a change; otherwise the list refreshes within an hour. */
export const LISTINGS_TAG = "listings";

/** Required by the licences of the data (data/README.md). */
export const DATA_CREDIT = {
  text: "© OpenStreetMap contributors (ODbL), Overture Maps Foundation",
  href: "https://www.openstreetmap.org/copyright",
} as const;

const onWebsite = and(eq(listings.isVisible, true), isNotNull(listings.phone));

/** Every place guests can see, best first. Without the phone: that is given on request, so requests can be counted. */
export async function listListings(): Promise<SearchableListing[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(LISTINGS_TAG, RESTAURANTS_TAG);

  const rows = await db
    .select({
      id: listings.id,
      name: listings.name,
      aliases: listings.aliases,
      tags: listings.tags,
      district: listings.district,
      address: listings.address,
      lat: listings.lat,
      lon: listings.lon,
      cuisines: listings.cuisines,
      hours: listings.hours,
      instagram: listings.instagram,
    })
    .from(listings)
    .leftJoin(branches, eq(branches.listingId, listings.id))
    .where(and(onWebsite, or(isNull(branches.id), ne(branches.status, "published"))))
    .orderBy(asc(listings.position));
  return rows.map(({ aliases, tags, ...listing }) => ({ ...listing, searchText: searchTextOf({ ...listing, aliases, tags }) }));
}

/** The phone of a place guests can see, or null. */
export async function listingPhone(id: string): Promise<string | null> {
  const [row] = await db
    .select({ phone: listings.phone })
    .from(listings)
    .where(and(eq(listings.id, id), onWebsite))
    .limit(1);
  return row?.phone ?? null;
}
