import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { branches, diningTables, listings, restaurants, zones, type PerkValue } from "@/db/schema";
import type { OpeningHours } from "@/lib/hours";
import { searchTextOf } from "@/lib/listings/search";

/**
 * Public restaurant data for the guest site. Everything here is the same for
 * every visitor, so it is cached with `use cache` and tagged for on-demand
 * invalidation after an admin edit:
 *
 *   revalidateTag(RESTAURANTS_TAG)        any listing change
 *   revalidateTag(branchTag(slug))        one branch page
 *
 * Availability is NOT cached here; see ./slots-loader.ts.
 */

export const RESTAURANTS_TAG = "restaurants";
export const branchTag = (slug: string): string => `branch:${slug}`;

export { showDemo } from "./visibility";

export interface BranchCard {
  id: string;
  slug: string;
  name: string;
  restaurantName: string;
  restaurantSlug: string;
  isDemo: boolean;
  bookingVia: "restaurant" | "joyband";
  hoursKnown: boolean;
  city: string;
  district: string | null;
  cuisines: string[];
  features: string[];
  occasions: string[];
  priceLevel: number | null;
  avgBillUzs: number | null;
  rating: string | null;
  perks: Record<string, PerkValue>;
  coverUrl: string | null;
  hours: OpeningHours;
  bookingSettings: unknown;
  aboutUz: string | null;
  aboutRu: string | null;
  aboutEn: string | null;
  /** Pre-normalised Latin/Cyrillic search haystack (including open-data aliases/tags). */
  searchText: string;
}

export interface BranchTable {
  id: string;
  label: string;
  zoneId: string | null;
  seatsMin: number;
  seatsMax: number;
  isActive: boolean;
}

export interface BranchDetail extends BranchCard {
  restaurantId: string;
  addressUz: string | null;
  addressRu: string | null;
  addressEn: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  instagram: string | null;
  telegram: string | null;
  photos: string[];
  menuUrl: string | null;
  dressCode: string | null;
  descriptionUz: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  updatedAt: Date;
  zones: { id: string; name: string }[];
  tables: BranchTable[];
  /** Other published branches of the same restaurant. */
  siblings: { slug: string; name: string; district: string | null }[];
}

const cardColumns = {
  id: branches.id,
  slug: branches.slug,
  name: branches.name,
  restaurantName: restaurants.name,
  restaurantSlug: restaurants.slug,
  isDemo: restaurants.isDemo,
  bookingVia: branches.bookingVia,
  hoursKnown: branches.hoursKnown,
  city: branches.city,
  district: branches.district,
  cuisines: branches.cuisines,
  features: branches.features,
  occasions: branches.occasions,
  priceLevel: branches.priceLevel,
  avgBillUzs: branches.avgBillUzs,
  rating: branches.rating,
  perks: branches.perks,
  coverUrl: branches.coverUrl,
  hours: branches.hours,
  bookingSettings: branches.bookingSettings,
  aboutUz: branches.aboutUz,
  aboutRu: branches.aboutRu,
  aboutEn: branches.aboutEn,
};

function visible(includeDemo: boolean) {
  const published = and(eq(branches.status, "published"), eq(restaurants.status, "published"));
  return includeDemo ? published : and(published, eq(restaurants.isDemo, false));
}

/** All published branches: direct partners first, then curated open-data order, then name. */
export async function listPublishedBranches(includeDemo: boolean): Promise<BranchCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(RESTAURANTS_TAG);

  const rows = await db
    .select({
      ...cardColumns,
      addressUz: branches.addressUz,
      aliases: listings.aliases,
      tags: listings.tags,
    })
    .from(branches)
    .innerJoin(restaurants, eq(branches.restaurantId, restaurants.id))
    .leftJoin(listings, eq(branches.listingId, listings.id))
    .where(visible(includeDemo))
    .orderBy(
      sql`case when ${branches.bookingVia} = 'restaurant' then 0 else 1 end`,
      sql`${listings.position} asc nulls last`,
      asc(branches.name),
    );

  return rows.map(({ addressUz, aliases, tags, ...card }) => ({
    ...card,
    searchText: searchTextOf({
      name: `${card.name} ${card.restaurantName}`,
      aliases: aliases ?? [],
      district: card.district ?? card.city,
      address: addressUz,
      tags: [...(tags ?? []), ...card.cuisines, ...card.features],
    }),
  }));
}

/** One published branch with what the page and availability need, or null. */
export async function getBranchBySlug(slug: string, includeDemo: boolean): Promise<BranchDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(RESTAURANTS_TAG, branchTag(slug));

  const [row] = await db
    .select({
      ...cardColumns,
      restaurantId: branches.restaurantId,
      addressUz: branches.addressUz,
      addressRu: branches.addressRu,
      addressEn: branches.addressEn,
      lat: branches.lat,
      lng: branches.lng,
      phone: branches.phone,
      instagram: branches.instagram,
      telegram: branches.telegram,
      photos: branches.photos,
      menuUrl: branches.menuUrl,
      dressCode: branches.dressCode,
      descriptionUz: restaurants.descriptionUz,
      descriptionRu: restaurants.descriptionRu,
      descriptionEn: restaurants.descriptionEn,
      updatedAt: branches.updatedAt,
    })
    .from(branches)
    .innerJoin(restaurants, eq(branches.restaurantId, restaurants.id))
    .where(and(eq(branches.slug, slug), visible(includeDemo)))
    .limit(1);
  if (!row) return null;

  const [zoneRows, tableRows, siblingRows] = await Promise.all([
    db
      .select({ id: zones.id, name: zones.name })
      .from(zones)
      .where(eq(zones.branchId, row.id))
      .orderBy(asc(zones.sort), asc(zones.name)),
    db
      .select({
        id: diningTables.id,
        label: diningTables.label,
        zoneId: diningTables.zoneId,
        seatsMin: diningTables.seatsMin,
        seatsMax: diningTables.seatsMax,
        isActive: diningTables.isActive,
      })
      .from(diningTables)
      .where(and(eq(diningTables.branchId, row.id), eq(diningTables.isActive, true))),
    db
      .select({ slug: branches.slug, name: branches.name, district: branches.district })
      .from(branches)
      .where(and(eq(branches.restaurantId, row.restaurantId), eq(branches.status, "published")))
      .orderBy(asc(branches.name)),
  ]);

  return {
    ...row,
    searchText: searchTextOf({
      name: `${row.name} ${row.restaurantName}`,
      aliases: [],
      district: row.district ?? row.city,
      address: row.addressUz,
      tags: [...row.cuisines, ...row.features],
    }),
    zones: zoneRows,
    tables: tableRows,
    siblings: siblingRows.filter((s) => s.slug !== slug),
  };
}

/** Active tables of several branches, for the discovery list's free-slot chips. */
export async function listTablesForBranches(branchIds: readonly string[]): Promise<(BranchTable & { branchId: string })[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(RESTAURANTS_TAG);
  if (branchIds.length === 0) return [];
  return db
    .select({
      id: diningTables.id,
      branchId: diningTables.branchId,
      label: diningTables.label,
      zoneId: diningTables.zoneId,
      seatsMin: diningTables.seatsMin,
      seatsMax: diningTables.seatsMax,
      isActive: diningTables.isActive,
    })
    .from(diningTables)
    .where(and(inArray(diningTables.branchId, [...branchIds]), eq(diningTables.isActive, true)));
}
