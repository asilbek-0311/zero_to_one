import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { id, timestamps, tstz } from "./columns";
import { bookingSource, bookingStatus } from "./enums";
import { diningTables } from "./floor";
import { users } from "./identity";
import { branches, restaurants } from "./restaurants";

/** Restaurant CRM: one row per guest per restaurant (brand). */
export const guests = pgTable(
  "guests",
  {
    id: id(),
    restaurantId: uuid("restaurant_id")
      .notNull()
      .references(() => restaurants.id, { onDelete: "cascade" }),
    /** Branch where the guest first appeared. */
    branchId: uuid("branch_id").references(() => branches.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    phone: text("phone"),
    telegramId: bigint("telegram_id", { mode: "number" }),
    tags: text("tags").array().notNull().default([]),
    notes: text("notes"),
    allergies: text("allergies"),
    visits: integer("visits").notNull().default(0),
    lastVisitAt: tstz("last_visit_at"),
    totalSpendUzs: bigint("total_spend_uzs", { mode: "number" }).notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    // F5: no duplicate CRM rows per restaurant + phone.
    uniqueIndex("guests_restaurant_phone_uq").on(t.restaurantId, t.phone).where(sql`${t.phone} IS NOT NULL`),
    index("guests_user_idx").on(t.userId),
  ],
);

/**
 * Double booking is prevented by an EXCLUDE constraint added in a custom
 * migration (drizzle cannot express it): no two blocking bookings on the same
 * table with overlapping tstzrange(starts_at, blocked_until).
 * See drizzle/*_booking_exclusion.sql and BLOCKING_STATUSES.
 */
export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    guestId: uuid("guest_id").references(() => guests.id, { onDelete: "set null" }),
    tableId: uuid("table_id").references(() => diningTables.id, { onDelete: "set null" }),
    partySize: smallint("party_size").notNull(),
    startsAt: tstz("starts_at").notNull(),
    /** Expected end of the visit. */
    endsAt: tstz("ends_at").notNull(),
    /** endsAt + buffer: the table is unavailable until then (F3). */
    blockedUntil: tstz("blocked_until").notNull(),
    status: bookingStatus("status").notNull(),
    source: bookingSource("source").notNull(),
    /** Campaign that brought the guest, e.g. "instagram" (src/lib/visits/source.ts). Null: unknown. */
    cameFrom: text("came_from"),
    /** Name typed on the form or by the host; the CRM row may differ. */
    guestName: text("guest_name"),
    occasion: text("occasion"),
    note: text("note"),
    guestConfirmed: boolean("guest_confirmed").notNull().default(false),
    /** Only for `pending` web drafts: hold ends here (F4). */
    expiresAt: tstz("expires_at"),
    seatedAt: tstz("seated_at"),
    clearedAt: tstz("cleared_at"),
    /**
     * Bill total from the POS (iiko) once the bill is closed, in UZS. NULL until
     * a closed-bill webhook records it; being non-NULL is the idempotency guard
     * that stops a retried webhook from counting the spend twice (SPEC 11.2).
     */
    billTotalUzs: bigint("bill_total_uzs", { mode: "number" }),
    /** The iiko order id behind billTotalUzs, for tracing and dedupe. */
    posOrderId: text("pos_order_id"),
    completedAt: tstz("completed_at"),
    cancelledAt: tstz("cancelled_at"),
    cancelledBy: text("cancelled_by", { enum: ["guest", "staff", "system"] }),
    reminderSentAt: tstz("reminder_sent_at"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (t) => [
    index("bookings_branch_starts_idx").on(t.branchId, t.startsAt),
    index("bookings_guest_idx").on(t.guestId),
    index("bookings_status_idx").on(t.status),
    check("bookings_party_check", sql`${t.partySize} > 0`),
    check("bookings_time_check", sql`${t.endsAt} > ${t.startsAt} AND ${t.blockedUntil} >= ${t.endsAt}`),
    check("bookings_pending_expiry_check", sql`${t.status} <> 'pending' OR ${t.expiresAt} IS NOT NULL`),
    check(
      "bookings_guest_check",
      sql`${t.guestId} IS NOT NULL OR ${t.status} IN ('pending', 'expired') OR ${t.source} = 'walk_in'`,
    ),
  ],
);

/** Audit trail of every booking change. */
export const bookingEvents = pgTable(
  "booking_events",
  {
    id: id(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    fromStatus: bookingStatus("from_status"),
    toStatus: bookingStatus("to_status"),
    actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    ...timestamps(),
  },
  (t) => [index("booking_events_booking_idx").on(t.bookingId)],
);

export const savedRestaurants = pgTable(
  "saved_restaurants",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    branchId: uuid("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    ...timestamps(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.branchId] })],
);
