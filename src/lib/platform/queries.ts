import "server-only";
import { and, asc, count, countDistinct, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { branches, memberships, restaurants, type PerkValue } from "@/db/schema";
import type { BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";
import type { RestaurantFilters, RestaurantRow, RestaurantStatus } from "./types";

/**
 * Reads for /platform. No authorisation here: callers have already checked
 * `loadPlatformAdmin()`. Ids from the URL are validated before they get here.
 */

const LIST_LIMIT = 500;

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function listRestaurants(filters: RestaurantFilters): Promise<RestaurantRow[]> {
  const where: SQL[] = [];
  if (filters.status) where.push(eq(restaurants.status, filters.status));
  if (filters.demo === "only") where.push(eq(restaurants.isDemo, true));
  if (filters.demo === "hide") where.push(eq(restaurants.isDemo, false));
  if (filters.q) {
    const needle = `%${escapeLike(filters.q)}%`;
    const match = or(ilike(restaurants.name, needle), ilike(restaurants.slug, needle));
    if (match) where.push(match);
  }

  const rows = await db
    .select({
      id: restaurants.id,
      name: restaurants.name,
      slug: restaurants.slug,
      status: restaurants.status,
      isDemo: restaurants.isDemo,
      createdAt: restaurants.createdAt,
      branchCount: countDistinct(branches.id),
      ownerCount: countDistinct(
        sql`CASE WHEN ${memberships.role} = 'owner' AND ${memberships.status} = 'active' THEN ${memberships.id} END`,
      ),
    })
    .from(restaurants)
    .leftJoin(branches, eq(branches.restaurantId, restaurants.id))
    .leftJoin(memberships, eq(memberships.restaurantId, restaurants.id))
    .where(where.length > 0 ? and(...where) : undefined)
    .groupBy(restaurants.id)
    .orderBy(desc(restaurants.createdAt))
    .limit(LIST_LIMIT);

  return rows.map((r) => ({ ...r, createdAt: r.createdAt.getTime() }));
}

export interface PlatformRestaurant {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  descriptionUz: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  status: RestaurantStatus;
  isDemo: boolean;
  createdAt: number;
}

export async function loadRestaurant(id: string): Promise<PlatformRestaurant | null> {
  const [row] = await db
    .select({
      id: restaurants.id,
      name: restaurants.name,
      slug: restaurants.slug,
      logoUrl: restaurants.logoUrl,
      descriptionUz: restaurants.descriptionUz,
      descriptionRu: restaurants.descriptionRu,
      descriptionEn: restaurants.descriptionEn,
      status: restaurants.status,
      isDemo: restaurants.isDemo,
      createdAt: restaurants.createdAt,
    })
    .from(restaurants)
    .where(eq(restaurants.id, id))
    .limit(1);
  return row ? { ...row, createdAt: row.createdAt.getTime() } : null;
}

export interface PlatformBranchRow {
  id: string;
  name: string;
  slug: string;
  city: string;
  district: string | null;
  status: RestaurantStatus;
  hasStaffChat: boolean;
  staffChatTitle: string | null;
  bookingVia: "restaurant" | "joyband";
}

export async function listBranches(restaurantId: string): Promise<PlatformBranchRow[]> {
  const rows = await db
    .select({
      id: branches.id,
      name: branches.name,
      slug: branches.slug,
      city: branches.city,
      district: branches.district,
      status: branches.status,
      staffChatId: branches.staffChatId,
      staffChatTitle: branches.staffChatTitle,
      bookingVia: branches.bookingVia,
    })
    .from(branches)
    .where(eq(branches.restaurantId, restaurantId))
    .orderBy(asc(branches.name));
  return rows.map(({ staffChatId, ...r }) => ({ ...r, hasStaffChat: staffChatId !== null }));
}

export interface PlatformBranch {
  id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  slug: string;
  city: string;
  district: string | null;
  addressUz: string | null;
  addressRu: string | null;
  addressEn: string | null;
  lat: number | null;
  lng: number | null;
  phone: string | null;
  instagram: string | null;
  telegram: string | null;
  staffChatId: number | null;
  staffChatTitle: string | null;
  bookingVia: "restaurant" | "joyband";
  cuisines: string[];
  features: string[];
  occasions: string[];
  priceLevel: number | null;
  avgBillUzs: number | null;
  hours: OpeningHours;
  photos: string[];
  coverUrl: string | null;
  menuUrl: string | null;
  aboutUz: string | null;
  aboutRu: string | null;
  aboutEn: string | null;
  dressCode: string | null;
  perks: Record<string, PerkValue>;
  bookingSettings: Partial<BookingSettings>;
  status: RestaurantStatus;
}

/** The branch, only when it belongs to `restaurantId` (both come from the URL). */
export async function loadBranch(restaurantId: string, branchId: string): Promise<PlatformBranch | null> {
  const [row] = await db
    .select({
      id: branches.id,
      restaurantId: branches.restaurantId,
      restaurantName: restaurants.name,
      name: branches.name,
      slug: branches.slug,
      city: branches.city,
      district: branches.district,
      addressUz: branches.addressUz,
      addressRu: branches.addressRu,
      addressEn: branches.addressEn,
      lat: branches.lat,
      lng: branches.lng,
      phone: branches.phone,
      instagram: branches.instagram,
      telegram: branches.telegram,
      staffChatId: branches.staffChatId,
      staffChatTitle: branches.staffChatTitle,
      bookingVia: branches.bookingVia,
      cuisines: branches.cuisines,
      features: branches.features,
      occasions: branches.occasions,
      priceLevel: branches.priceLevel,
      avgBillUzs: branches.avgBillUzs,
      hours: branches.hours,
      photos: branches.photos,
      coverUrl: branches.coverUrl,
      menuUrl: branches.menuUrl,
      aboutUz: branches.aboutUz,
      aboutRu: branches.aboutRu,
      aboutEn: branches.aboutEn,
      dressCode: branches.dressCode,
      perks: branches.perks,
      bookingSettings: branches.bookingSettings,
      status: branches.status,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(and(eq(branches.id, branchId), eq(branches.restaurantId, restaurantId)))
    .limit(1);
  return row ?? null;
}

/** Global counts for the list header. */
export async function restaurantTotals(): Promise<Record<RestaurantStatus, number>> {
  const rows = await db.select({ status: restaurants.status, n: count() }).from(restaurants).groupBy(restaurants.status);
  const totals: Record<RestaurantStatus, number> = { draft: 0, published: 0, hidden: 0 };
  return rows.reduce((acc, r) => ({ ...acc, [r.status]: r.n }), totals);
}
