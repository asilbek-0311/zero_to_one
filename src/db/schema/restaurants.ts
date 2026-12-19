import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";
import { id, timestamps, tstz } from "./columns";
import { membershipRole, membershipStatus, restaurantStatus } from "./enums";
import { users } from "./identity";
import { listings } from "./listings";

export interface RolePermissions {
  seeSpend: boolean;
  reports: boolean;
  editFloor: boolean;
  manageTeam: boolean;
  deposits: boolean;
}

export interface LocalizedPerk {
  uz?: string;
  ru?: string;
  en?: string;
}

/** Per-locale perk object, or a legacy single string ("uz / ru"). */
export type PerkValue = LocalizedPerk | string;

/** A brand. Has one or more branches. */
export const restaurants = pgTable("restaurants", {
  id: id(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logoUrl: text("logo_url"),
  descriptionUz: text("description_uz"),
  descriptionRu: text("description_ru"),
  descriptionEn: text("description_en"),
  /** Per-role toggles; MVP uses fixed defaults (see lib/auth/permissions). */
  permissions: jsonb("permissions").$type<Partial<Record<"manager" | "host", Partial<RolePermissions>>>>(),
  status: restaurantStatus("status").notNull().default("draft"),
  isDemo: boolean("is_demo").notNull().default(false),
  ...timestamps(),
});

export const branches = pgTable(
  "branches",
  {
    id: id(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    city: text("city").notNull(),
    district: text("district"),
    addressUz: text("address_uz"),
    addressRu: text("address_ru"),
    addressEn: text("address_en"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    phone: text("phone"),
    instagram: text("instagram"),
    telegram: text("telegram"),
    /** Telegram chat that receives new requests with Accept/Decline. */
    staffChatId: bigint("staff_chat_id", { mode: "number" }),
    /** Title of the connected Telegram group, captured when the bot links it. */
    staffChatTitle: text("staff_chat_title"),
    cuisines: text("cuisines").array().notNull().default([]),
    features: text("features").array().notNull().default([]),
    occasions: text("occasions").array().notNull().default([]),
    priceLevel: smallint("price_level"),
    avgBillUzs: integer("avg_bill_uzs"),
    hours: jsonb("hours").$type<OpeningHours>().notNull().default({}),
    photos: text("photos").array().notNull().default([]),
    coverUrl: text("cover_url"),
    menuUrl: text("menu_url"),
    aboutUz: text("about_uz"),
    aboutRu: text("about_ru"),
    aboutEn: text("about_en"),
    dressCode: text("dress_code"),
    /** Occasion -> per-locale perk text, e.g. { anniversary: { uz: "…", ru: "…" } }. */
    perks: jsonb("perks").$type<Record<string, PerkValue>>().notNull().default({}),
    bookingSettings: jsonb("booking_settings").$type<Partial<BookingSettings>>().notNull().default({}),
    /**
     * Who answers booking requests. `restaurant`: its own staff, with live
     * tables. `joyband`: it has not signed up yet, so our team calls it and
     * confirms (/platform/bookings); tables are placeholders.
     */
    bookingVia: text("booking_via", { enum: ["restaurant", "joyband"] }).notNull().default("restaurant"),
    /** False when `hours` are our usual guess: bookable, but not shown as a fact. */
    hoursKnown: boolean("hours_known").notNull().default(true),
    /** The open-data place this branch was made from. */
    listingId: text("listing_id")
      .unique()
      .references(() => listings.id, { onDelete: "set null" }),
    rating: numeric("rating", { precision: 2, scale: 1 }),
    status: restaurantStatus("status").notNull().default("draft"),
    ...timestamps(),
  },
  (t) => [index("branches_restaurant_idx").on(t.restaurantId), index("branches_city_idx").on(t.city)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    /** Empty = all branches of the restaurant. */
    branchIds: uuid("branch_ids").array().notNull().default([]),
    role: membershipRole("role").notNull(),
    status: membershipStatus("status").notNull().default("invited"),
    ...timestamps(),
  },
  (t) => [
    index("memberships_user_idx").on(t.userId),
    index("memberships_restaurant_idx").on(t.restaurantId),
    /** One membership per user per restaurant; invite accepts upsert on this. */
    uniqueIndex("memberships_user_restaurant_uniq").on(t.userId, t.restaurantId),
  ],
);

/**
 * One-time Telegram deep-link invites (`/start invite_<token>`). Only the
 * SHA-256 hash is stored. Accepting creates or reactivates a membership row.
 */
export const staffInvites = pgTable(
  "staff_invites",
  {
    id: id(),
    tokenHash: text("token_hash").notNull().unique(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    /** Empty = all branches of the restaurant. */
    branchIds: uuid("branch_ids").array().notNull().default([]),
    role: membershipRole("role").notNull(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    acceptedByUserId: uuid("accepted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    acceptedAt: tstz("accepted_at"),
    revokedAt: tstz("revoked_at"),
    expiresAt: tstz("expires_at").notNull(),
    ...timestamps(),
  },
  (t) => [index("staff_invites_restaurant_idx").on(t.restaurantId)],
);
