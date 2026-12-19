import { z } from "zod";
import { MOODS, type Mood } from "./moods";

/**
 * Validation for public URL and form inputs: slot lookups and discovery
 * filters. Everything from the browser goes through these schemas.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Real calendar date in YYYY-MM-DD (rejects 2026-02-30). */
export const isoDateSchema = z
  .string()
  .regex(ISO_DATE, "Expected YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, d));
    return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  }, "Not a real date");

export const slugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:MM");

/** Hard upper bound; each branch's `maxPartyOnline` is enforced by the engine. */
export const MAX_PARTY = 50;
export const partySchema = z.coerce.number().int().min(1).max(MAX_PARTY);

export const slotQuerySchema = z.object({
  slug: slugSchema,
  date: isoDateSchema,
  party: partySchema,
});
export type SlotQueryInput = z.infer<typeof slotQuerySchema>;

export const PRICE_LEVELS = [1, 2, 3, 4] as const;
export const DEFAULT_PARTY = 2;

export interface DiscoveryFilters {
  q: string;
  cuisine: string | null;
  /** Maximum price level, 1–4. */
  price: number | null;
  date: string | null;
  party: number;
  time: string | null;
  /** Sort by distance from the guest (needs the near-me cookie). */
  near: boolean;
  /** Only direct partners (`booking_via = 'restaurant'`). */
  partner: boolean;
  /** One-tap reason to go out, see ./moods.ts. */
  mood: Mood | null;
}

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Lenient: invalid values fall back to "no filter" instead of an error page. */
export function parseDiscoveryParams(raw: RawParams): DiscoveryFilters {
  const q = (first(raw.q) ?? "").trim().slice(0, 80);
  const cuisine = slugSchema.safeParse(first(raw.cuisine));
  const price = z.coerce.number().int().min(1).max(4).safeParse(first(raw.price));
  const date = isoDateSchema.safeParse(first(raw.date));
  const party = partySchema.safeParse(first(raw.party));
  const time = timeSchema.safeParse(first(raw.time));
  const mood = z.enum(MOODS).safeParse(first(raw.mood));
  return {
    q,
    cuisine: cuisine.success ? cuisine.data : null,
    price: price.success ? price.data : null,
    date: date.success ? date.data : null,
    party: party.success ? party.data : DEFAULT_PARTY,
    time: time.success ? time.data : null,
    near: first(raw.near) === "1",
    partner: first(raw.partner) === "1",
    mood: mood.success ? mood.data : null,
  };
}

/** The phone list opens with 12 places and grows by 24 (`?show=36`). */
export const LISTINGS_FIRST = 12;
export const LISTINGS_STEP = 24;

export function parseShown(raw: RawParams): number {
  const shown = z.coerce.number().int().min(LISTINGS_FIRST).max(1000).safeParse(first(raw.show));
  return shown.success ? shown.data : LISTINGS_FIRST;
}

/** Query string for discovery links, dropping empty values. */
export function discoveryQuery(filters: Partial<DiscoveryFilters>): Record<string, string> {
  const entries = Object.entries(filters).filter(
    ([key, value]) =>
      value !== null && value !== undefined && value !== "" && value !== false && !(key === "party" && value === DEFAULT_PARTY),
  );
  return Object.fromEntries(entries.map(([key, value]) => [key, value === true ? "1" : String(value)]));
}
