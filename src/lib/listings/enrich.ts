import type { FEATURES, Occasion } from "@/lib/restaurants/presentation";

type Feature = (typeof FEATURES)[number];

/** What the open data says about a place (`listings.kind` and `listings.details`). */
export interface ListingSignals {
  kind: string;
  details: Readonly<Record<string, unknown>>;
}

export interface DerivedTags {
  features: Feature[];
  occasions: Occasion[];
}

const text = (value: unknown): string => (typeof value === "string" ? value.trim().toLowerCase() : "");

const WIFI_VALUES = new Set(["yes", "wlan", "wifi"]);
const HALAL_VALUES = new Set(["yes", "only"]);
const SMOKING_ROOM_VALUES = new Set(["yes", "dedicated", "isolated"]);

/**
 * Tags the open data supports well enough to show guests as facts:
 * `outdoor_seating=yes` is a terrace, `internet_access=wlan` is wifi,
 * `diet:halal=yes` is halal, and a banquet hall suits birthdays and family
 * dinners. Hookah is left out on purpose: a place that allows smoking does not
 * necessarily serve hookah (see `isHookahCandidate`).
 */
export function deriveTags(listing: ListingSignals): DerivedTags {
  const { details } = listing;
  const features: Feature[] = [];
  if (text(details.outdoor_seating) === "yes") features.push("terrace");
  if (WIFI_VALUES.has(text(details.internet_access))) features.push("wifi");
  if (HALAL_VALUES.has(text(details["diet:halal"]))) features.push("halal");

  const occasions: Occasion[] = listing.kind === "banquet_hall" ? ["birthday", "family"] : [];
  return { features, occasions };
}

/** Allows smoking indoors: worth a call to ask about hookah, not a fact to publish. */
export function isHookahCandidate(listing: ListingSignals): boolean {
  return SMOKING_ROOM_VALUES.has(text(listing.details.smoking));
}

/** The derived tags a branch does not have yet; empty lists when nothing is new. */
export function missingTags(current: { features: readonly string[]; occasions: readonly string[] }, derived: DerivedTags): DerivedTags {
  return {
    features: derived.features.filter((f) => !current.features.includes(f)),
    occasions: derived.occasions.filter((o) => !current.occasions.includes(o)),
  };
}

export const isEmpty = (tags: DerivedTags): boolean => tags.features.length === 0 && tags.occasions.length === 0;
