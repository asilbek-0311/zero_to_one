import { boolean, date, index, integer, jsonb, pgTable, text, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { id, timestamps, tstz } from "./columns";
import { integrationProvider, notificationChannel, notificationStatus } from "./enums";
import { users } from "./identity";
import { branches } from "./restaurants";

/**
 * Outbound message queue. Everything to guests and staff goes through here and
 * is sent by /api/cron/notifications with retries (SPEC 7).
 */
export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    channel: notificationChannel("channel").notNull(),
    /** Telegram chat id, email address or phone. */
    recipient: text("recipient").notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    status: notificationStatus("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: tstz("next_attempt_at").notNull().defaultNow(),
    sentAt: tstz("sent_at"),
    error: text("error"),
    ...timestamps(),
  },
  (t) => [index("notifications_due_idx").on(t.status, t.nextAttemptAt)],
);

/** Fixed-window rate limit counters (Postgres instead of Upstash). */
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowEndsAt: tstz("window_ends_at").notNull(),
});

/**
 * Interest in restaurants that are listed by phone (src/lib/listings): who
 * asked for the number, copied it, or tapped Call. One row per person,
 * restaurant, action and day; `hits` counts repeats. `visitor` is a keyed hash
 * that changes every day, so no one can be followed or identified.
 */
export const listingEvents = pgTable(
  "listing_events",
  {
    id: id(),
    /** `listings.id`. No foreign key: the numbers outlive a removed place. */
    listingId: text("listing_id").notNull(),
    action: text("action", { enum: ["reveal", "copy", "call"] }).notNull(),
    /** Tashkent calendar day. */
    day: date("day", { mode: "string" }).notNull(),
    visitor: text("visitor").notNull(),
    hits: integer("hits").notNull().default(1),
    /** Where they came from, e.g. "instagram" (`?from=instagram`). */
    source: text("source"),
    ...timestamps(),
  },
  (t) => [
    unique("listing_events_once_a_day").on(t.day, t.visitor, t.listingId, t.action),
    index("listing_events_listing_idx").on(t.listingId, t.day),
  ],
);

/**
 * Visits to the guest site: one row per person per Tashkent day. `visitor` is
 * the same daily keyed hash as in `listing_events`, so it identifies no one.
 * Written by POST /api/visits after a few seconds on a page; robots and the
 * team are left out (src/lib/visits/record.ts).
 */
export const siteVisits = pgTable(
  "site_visits",
  {
    id: id(),
    day: date("day", { mode: "string" }).notNull(),
    visitor: text("visitor").notNull(),
    /** Where the first visit of the day came from, e.g. "instagram". Null: typed the address or unknown. */
    source: text("source"),
    /** Pages they stayed on. */
    pages: integer("pages").notNull().default(1),
    openedRestaurant: boolean("opened_restaurant").notNull().default(false),
    ...timestamps(),
  },
  (t) => [unique("site_visits_once_a_day").on(t.day, t.visitor)],
);

/** Live shows (SPEC 5.2). Deferred in the MVP UI; table kept for later. */
export const events = pgTable(
  "events",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    titleUz: text("title_uz"),
    titleRu: text("title_ru"),
    titleEn: text("title_en"),
    kind: text("kind", { enum: ["music", "show", "tasting", "other"] }).notNull().default("other"),
    startsAt: tstz("starts_at").notNull(),
    endsAt: tstz("ends_at"),
    coverUrl: text("cover_url"),
    note: text("note"),
    ...timestamps(),
  },
  (t) => [index("events_branch_starts_idx").on(t.branchId, t.startsAt)],
);

/**
 * POS integration per branch (SPEC 11.2). One row per branch per provider.
 *
 * `credentialsEnc` is an AES-256-GCM blob (see src/lib/crypto/secret-box.ts):
 * the restaurant's own secrets (iiko apiKey, appId, clientSecret) never sit in
 * the clear. `organizationId` is iiko's own id for the venue and is not secret,
 * so it stays plaintext for lookups when a webhook arrives. `tableMapping` maps
 * an iiko table id to one of our `dining_tables.id`.
 */
export interface IikoTableMapping {
  /** iiko restaurant-section table id -> our dining_tables.id. */
  [iikoTableId: string]: string;
}

export const integrations = pgTable(
  "integrations",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    provider: integrationProvider("provider").notNull(),
    enabled: boolean("enabled").notNull().default(false),
    /** iiko organizationId (not secret): the key a webhook is matched on. */
    organizationId: text("organization_id"),
    /** iiko terminalGroupId, used to list restaurant sections. */
    terminalGroupId: text("terminal_group_id"),
    /** Encrypted JSON of the provider's secrets. Never logged or returned to clients. */
    credentialsEnc: text("credentials_enc"),
    /** Shared secret iiko echoes in the webhook Authorization header. */
    webhookSecret: text("webhook_secret"),
    tableMapping: jsonb("table_mapping").$type<IikoTableMapping>().notNull().default({}),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex("integrations_branch_provider_uq").on(t.branchId, t.provider),
    // Webhooks arrive keyed by organizationId; look the integration up fast.
    index("integrations_org_idx").on(t.provider, t.organizationId),
  ],
);

// TODO(spec 11): the `payments` table arrives with the PaymentProvider work;
// nothing in the MVP depends on it.
