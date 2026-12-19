import { pgEnum } from "drizzle-orm/pg-core";

export const restaurantStatus = pgEnum("restaurant_status", [
  "draft",
  "published",
  "hidden",
]);

export const membershipRole = pgEnum("membership_role", [
  "owner",
  "manager",
  "host",
]);

export const membershipStatus = pgEnum("membership_status", [
  "invited",
  "active",
  "disabled",
]);

export const tableShape = pgEnum("table_shape", ["round", "rect"]);

/** POS/integration providers a branch can connect (SPEC 11.2). Only iiko in v1. */
export const integrationProvider = pgEnum("integration_provider", ["iiko"]);

/**
 * `pending` = web draft awaiting Telegram confirmation (holds its table until
 * `expires_at`). `expired` = draft that was never confirmed.
 * See docs/SPEC-MVP.md section 2 and fix F2.
 */
export const BOOKING_STATUSES = [
  "pending",
  "requested",
  "confirmed",
  "declined",
  "seated",
  "clearing",
  "completed",
  "cancelled",
  "no_show",
  "expired",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const bookingStatus = pgEnum("booking_status", BOOKING_STATUSES);

/** Statuses that occupy a table. Must match the exclusion constraint SQL. */
export const BLOCKING_STATUSES = [
  "pending",
  "requested",
  "confirmed",
  "seated",
  "clearing",
] as const satisfies readonly BookingStatus[];

export const bookingSource = pgEnum("booking_source", [
  "web",
  "telegram",
  "phone",
  "walk_in",
  "instagram",
]);

export const notificationChannel = pgEnum("notification_channel", [
  "telegram",
  "email",
  "sms",
]);

export const notificationStatus = pgEnum("notification_status", [
  "queued",
  "sent",
  "failed",
]);
