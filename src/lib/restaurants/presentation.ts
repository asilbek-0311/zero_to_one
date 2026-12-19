/**
 * Pure helpers that turn branch data into what the guest pages show.
 * Shared by server and client components; no database access.
 */

export type PublicLocale = "uz" | "ru" | "en";

/** Known taxonomy keys with translations in messages/*.json (`Taxonomy.*`). */
export const CUISINES = ["uzbek", "central-asian", "caucasian", "grill", "european", "russian", "bakery"] as const;
export const FEATURES = [
  "terrace",
  "rooftop",
  "live-music",
  "hookah",
  "open-late",
  "halal",
  "kids-room",
  "parking",
  "wifi",
  "vegetarian",
  "pet-friendly",
] as const;
export const OCCASIONS = ["anniversary", "birthday", "date-night", "family", "business", "friends"] as const;
export type Occasion = (typeof OCCASIONS)[number];

export function isKnown<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

/** Tile colours from the design tokens, as Tailwind classes. */
const TONES = ["bg-art-orchid", "bg-art-blue", "bg-art-teal", "bg-art-violet", "bg-plum"] as const;
export type Tone = (typeof TONES)[number];

/** Stable colour for a restaurant, so its cards and hero always match. */
export function toneFor(key: string): Tone {
  let hash = 7;
  for (const char of key) hash = (hash * 31 + char.charCodeAt(0)) % 9973;
  return TONES[hash % TONES.length];
}

/** First letter for the monogram on cards and heroes. */
export function monogram(name: string): string {
  return name.trim().charAt(0).toUpperCase() || "J";
}

/** Price level clamped to 1–4, or null when unknown. */
export function clampPriceLevel(level: number | null | undefined): 1 | 2 | 3 | 4 | null {
  if (!level) return null;
  return Math.min(4, Math.max(1, Math.round(level))) as 1 | 2 | 3 | 4;
}

/** "4,5": Uzbek and Russian write a decimal comma. */
export function formatRating(rating: string): string {
  return rating.replace(".", ",");
}

/** "250 000" — UZS with spaces between thousands (SPEC 2). */
export function formatUzs(amount: number): string {
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
}

/**
 * Pick the locale's text from a per-locale set. English falls back to
 * Russian until English copy ships (SPEC-MVP 5), then to any value.
 */
export function pickLocalized(
  values: { uz?: string | null; ru?: string | null; en?: string | null },
  locale: PublicLocale,
): string {
  const order: PublicLocale[] = locale === "uz" ? ["uz", "ru", "en"] : locale === "ru" ? ["ru", "uz", "en"] : ["en", "ru", "uz"];
  for (const key of order) {
    const value = values[key]?.trim();
    if (value) return value;
  }
  return "";
}

export interface LocalizedPerk {
  uz?: string | null;
  ru?: string | null;
  en?: string | null;
}

export type PerkValue = LocalizedPerk | string;

/**
 * Pick the locale's text from a per-locale perk object. Also handles legacy
 * `"Uzbek / Russian"` strings stored before per-locale perk fields existed.
 */
export function localizePerk(perk: PerkValue | null | undefined, locale: PublicLocale): string {
  // jsonb may hold anything (null, numbers) despite the type; never throw while rendering.
  if (perk === null || perk === undefined) return "";
  if (typeof perk === "object") return pickLocalized(perk, locale);
  if (typeof perk !== "string") return "";
  const parts = perk.split(" / ").map((p) => p.trim()).filter(Boolean);
  if (parts.length !== 2) return perk.trim();
  return locale === "uz" ? parts[0] : parts[1];
}

/** Text search over a branch: name, restaurant, district and translated cuisine labels. */
export function matchesQuery(haystack: readonly (string | null | undefined)[], query: string): boolean {
  const needle = normalizeForSearch(query);
  if (!needle) return true;
  return haystack.some((value) => value && normalizeForSearch(value).includes(needle));
}

/** Lower-case and fold the apostrophe variants used in Uzbek Latin (o', g', o‘, oʻ). */
export function normalizeForSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bb\u02bc`´]/g, "'")
    .replace(/ё/g, "е")
    .trim();
}
