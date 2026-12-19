import { z } from "zod";
import { bookingSettingsSchema } from "@/lib/booking-settings";
import { isImageUrl, MAX_PHOTOS } from "@/lib/media/rules";
import { openingHoursSchema } from "@/lib/hours";
import { CUISINES, FEATURES, OCCASIONS } from "@/lib/restaurants/presentation";
import { isValidSlug, SLUG_MAX } from "./slug";
import { RESTAURANT_STATUSES, type RestaurantFilters } from "./types";

/**
 * Input schemas for every platform-admin Server Action. Client-safe, so the
 * forms validate with the same rules before sending.
 */

const uuid = z.uuid();

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(SLUG_MAX)
  .refine(isValidSlug, { message: "slug" });

/** Optional text: trimmed, empty string becomes null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const optionalUrl = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || isImageUrl(v), { message: "url" });

export const restaurantStatusSchema = z.enum(RESTAURANT_STATUSES);

export const createRestaurantSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  isDemo: z.boolean().default(false),
});

export const updateRestaurantSchema = z.object({
  restaurantId: uuid,
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  logoUrl: optionalUrl,
  descriptionUz: optionalText(4000),
  descriptionRu: optionalText(4000),
  descriptionEn: optionalText(4000),
  isDemo: z.boolean(),
});

export const setStatusSchema = z.object({ id: uuid, status: restaurantStatusSchema });

export const createBranchSchema = z.object({
  restaurantId: uuid,
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  city: z.string().trim().min(1).max(80),
});

const localizedPerkSchema = z
  .object({ uz: optionalText(200), ru: optionalText(200), en: optionalText(200) })
  .transform((p) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== null)) as Record<string, string>);

const knownList = <T extends readonly [string, ...string[]]>(list: T) =>
  z
    .array(z.enum(list))
    .max(list.length)
    .transform((values): string[] => [...new Set(values)]);

/** Telegram chat ids are negative for groups; they fit in a JS safe integer. */
const chatIdSchema = z
  .union([z.number().int().safe(), z.null()])
  .refine((v) => v === null || v !== 0, { message: "chat" });

export const updateBranchSchema = z.object({
  branchId: uuid,
  name: z.string().trim().min(1).max(120),
  slug: slugSchema,
  city: z.string().trim().min(1).max(80),
  district: optionalText(80),
  addressUz: optionalText(300),
  addressRu: optionalText(300),
  addressEn: optionalText(300),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  phone: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((v) => (v ? v.replace(/[\s()-]/g, "") : null))
    .refine((v) => v === null || /^\+\d{9,15}$/.test(v), { message: "phone" }),
  instagram: optionalText(100),
  telegram: optionalText(100),
  staffChatId: chatIdSchema,
  cuisines: knownList(CUISINES),
  features: knownList(FEATURES),
  occasions: knownList(OCCASIONS),
  priceLevel: z.number().int().min(1).max(4).nullable(),
  avgBillUzs: z.number().int().min(0).max(100_000_000).nullable(),
  /** Cover and photos are optional: the media editor writes them directly; absent keys stay as stored. */
  coverUrl: optionalUrl.optional(),
  menuUrl: optionalUrl,
  photos: z
    .array(z.string().trim().max(500).refine(isImageUrl))
    .max(MAX_PHOTOS)
    .optional(),
  aboutUz: optionalText(4000),
  aboutRu: optionalText(4000),
  aboutEn: optionalText(4000),
  dressCode: optionalText(200),
  /** Occasion -> per-locale perk; empty perks are dropped. */
  perks: z
    .partialRecord(z.enum(OCCASIONS), localizedPerkSchema)
    .transform((perks) => Object.fromEntries(Object.entries(perks).filter(([, p]) => p && Object.keys(p).length > 0))),
});

export const branchHoursSchema = z.object({ branchId: uuid, hours: openingHoursSchema });

export const branchBookingSettingsSchema = z.object({ branchId: uuid, settings: bookingSettingsSchema.partial() });

export const zoneSchema = z.object({
  branchId: uuid,
  zoneId: uuid.optional(),
  name: z.string().trim().min(1).max(60),
  sort: z.number().int().min(0).max(999).default(0),
});

export const deleteZoneSchema = z.object({ branchId: uuid, zoneId: uuid });

export const tableSchema = z
  .object({
    branchId: uuid,
    tableId: uuid.optional(),
    label: z.string().trim().min(1).max(12),
    zoneId: uuid.nullable(),
    seatsMin: z.number().int().min(1).max(100),
    seatsMax: z.number().int().min(1).max(100),
    shape: z.enum(["round", "rect"]),
    isActive: z.boolean(),
  })
  .refine((t) => t.seatsMin <= t.seatsMax, { path: ["seatsMin"] });

/** Quick setup: "T1..T8, 4 seats" style batch creation. */
export const tableBatchSchema = z.object({
  branchId: uuid,
  zoneId: uuid.nullable(),
  prefix: z.string().trim().max(6).default(""),
  from: z.number().int().min(1).max(999),
  count: z.number().int().min(1).max(50),
  seatsMin: z.number().int().min(1).max(100),
  seatsMax: z.number().int().min(1).max(100),
  shape: z.enum(["round", "rect"]),
}).refine((t) => t.seatsMin <= t.seatsMax, { path: ["seatsMin"] });

export const deleteTableSchema = z.object({ branchId: uuid, tableId: uuid });

export const inviteOwnerSchema = z.object({ restaurantId: uuid });
export const revokeInviteSchema = z.object({ restaurantId: uuid, inviteId: uuid });
export const memberStatusSchema = z.object({
  restaurantId: uuid,
  membershipId: uuid,
  status: z.enum(["active", "disabled"]),
});

export const localeSchema = z.enum(["uz", "ru"]);

/** List filters from the URL (`?status=&demo=&q=`). Unknown values are ignored. */
export function parseRestaurantFilters(params: Record<string, string | string[] | undefined>): RestaurantFilters {
  const first = (key: string) => {
    const v = params[key];
    return typeof v === "string" ? v : Array.isArray(v) ? v[0] : undefined;
  };
  const status = restaurantStatusSchema.safeParse(first("status"));
  const demo = first("demo");
  return {
    status: status.success ? status.data : null,
    demo: demo === "only" || demo === "hide" ? demo : null,
    q: (first("q") ?? "").trim().slice(0, 80),
  };
}
