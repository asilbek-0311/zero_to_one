import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db/client";
import { branches, diningTables, restaurants, zones, type PerkValue } from "@/db/schema";
import type { OpeningHours } from "@/lib/hours";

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

/** All published branches, best rated first. */
export async function listPublishedBranches(includeDemo: boolean): Promise<BranchCard[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(RESTAURANTS_TAG);

  return db
    .select(cardColumns)
    .from(branches)
    .innerJoin(restaurants, eq(branches.restaurantId, restaurants.id))
    .where(visible(includeDemo))
    .orderBy(asc(branches.name));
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
