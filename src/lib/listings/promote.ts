import { WEEKDAYS, type OpeningHours } from "@/lib/hours";
import { parseOsmHours } from "@/lib/osm-hours";
import { searchKey } from "./search";

/** Usual Tashkent dining hours used when open data has no readable hours (`hoursKnown: false`). */
export const DEFAULT_CONCIERGE_HOURS: OpeningHours = Object.fromEntries(
  WEEKDAYS.map((day) => [day, [{ open: "10:00", close: "23:00" }]]),
);

/** Placeholder tables for concierge (`booking_via = 'joyband'`) branches. */
export const CONCIERGE_PLACEHOLDER_TABLES = [
  { label: "1", seatsMin: 1, seatsMax: 12 },
  { label: "2", seatsMin: 1, seatsMax: 12 },
  { label: "3", seatsMin: 1, seatsMax: 12 },
  { label: "4", seatsMin: 1, seatsMax: 12 },
  { label: "5", seatsMin: 1, seatsMax: 12 },
  { label: "6", seatsMin: 1, seatsMax: 12 },
] as const;

export interface ListingSourceRow {
  id: string;
  name: string;
  phone: string | null;
  district: string;
  address: string | null;
  lat: number;
  lon: number;
  cuisines: string[];
  hours: string | null;
  openingHours: string | null;
  instagram: string | null;
  links: { website?: string; instagram?: string; telegram?: string; facebook?: string };
}

export interface PromotedPlacePlan {
  listingId: string;
  restaurantSlug: string;
  branchSlug: string;
  name: string;
  district: string;
  addressUz: string | null;
  addressRu: string | null;
  lat: number;
  lng: number;
  phone: string | null;
  instagram: string | null;
  telegram: string | null;
  cuisines: string[];
  hours: OpeningHours;
  hoursKnown: boolean;
}

function slugBase(value: string): string {
  const cleaned = searchKey(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return cleaned.length >= 2 ? cleaned : "joy";
}

/** Allocate a unique slug, preferring `<name>`, then `<name>-<district>`, then `<name>-2`, … */
export function allocateSlug(name: string, district: string | null, taken: Set<string>): string {
  const base = slugBase(name);
  if (!taken.has(base)) {
    taken.add(base);
    return base;
  }
  const dist = district ? slugBase(district) : "";
  if (dist && !base.endsWith(`-${dist}`)) {
    const withDistrict = `${base.slice(0, 60 - dist.length - 1)}-${dist}`;
    if (!taken.has(withDistrict)) {
      taken.add(withDistrict);
      return withDistrict;
    }
  }
  for (let n = 2; n < 10_000; n++) {
    const suffix = `-${n}`;
    const candidate = `${base.slice(0, 72 - suffix.length)}${suffix}`;
    if (!taken.has(candidate)) {
      taken.add(candidate);
      return candidate;
    }
  }
  throw new Error(`Could not allocate slug for "${name}"`);
}

/** Parse OSM or simplified hours; fall back to usual dining hours with `hoursKnown: false`. */
export function resolveListingHours(
  openingHours: string | null | undefined,
  hours: string | null | undefined,
): { hours: OpeningHours; hoursKnown: boolean } {
  const parsed = parseOsmHours(openingHours) ?? parseOsmHours(hours);
  if (parsed) return { hours: parsed, hoursKnown: true };
  return { hours: DEFAULT_CONCIERGE_HOURS, hoursKnown: false };
}

/** Turn one visible listing into a published `bookingVia: "joyband"` restaurant + branch plan. */
export function planPromotedPlace(
  listing: ListingSourceRow,
  takenRestaurantSlugs: Set<string>,
  takenBranchSlugs: Set<string>,
): PromotedPlacePlan {
  const branchSlug = allocateSlug(listing.name, listing.district, takenBranchSlugs);
  // Keep restaurant and branch slugs aligned whenever free.
  let restaurantSlug: string;
  if (!takenRestaurantSlugs.has(branchSlug)) {
    takenRestaurantSlugs.add(branchSlug);
    restaurantSlug = branchSlug;
  } else {
    restaurantSlug = allocateSlug(listing.name, listing.district, takenRestaurantSlugs);
  }
  const { hours, hoursKnown } = resolveListingHours(listing.openingHours, listing.hours);
  const telegramHandle = listing.links?.telegram?.replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "").trim() || null;

  return {
    listingId: listing.id,
    restaurantSlug,
    branchSlug,
    name: listing.name,
    district: listing.district,
    addressUz: listing.address,
    addressRu: listing.address,
    lat: listing.lat,
    lng: listing.lon,
    phone: listing.phone,
    instagram: listing.instagram,
    telegram: telegramHandle,
    cuisines: listing.cuisines,
    hours,
    hoursKnown,
  };
}
