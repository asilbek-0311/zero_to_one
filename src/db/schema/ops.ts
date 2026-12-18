import { index, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { id, timestamps, tstz } from "./columns";
import { notificationChannel, notificationStatus } from "./enums";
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

// TODO(spec 11): `payments` and `integrations` tables arrive with the
// PaymentProvider and IikoClient work; nothing in the MVP depends on them.
