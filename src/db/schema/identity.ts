import { bigint, boolean, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { id, timestamps, tstz } from "./columns";

export const users = pgTable("users", {
  id: id(),
  name: text("name").notNull(),
  /** E.164, verified through Telegram contact sharing. */
  phone: text("phone").unique(),
  email: text("email").unique(),
  telegramId: bigint("telegram_id", { mode: "number" }).unique(),
  telegramUsername: text("telegram_username"),
  locale: text("locale").notNull().default("uz"),
  avatarUrl: text("avatar_url"),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  ...timestamps(),
});

/**
 * Server-side sessions. The cookie holds a random token; only its SHA-256 hash
 * is stored, so a database leak does not leak live sessions.
 */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: tstz("expires_at").notNull(),
    ...timestamps(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/**
 * One-time tokens that link a browser to a Telegram account or group through
 * the bot deep link (`/start login_<token>`, `/start bk_<token>`, or
 * `startgroup=grp_<token>`).
 * The browser polls with the raw token; the bot marks it `confirmed`.
 */
export const telegramLinkTokens = pgTable("telegram_link_tokens", {
  id: id(),
  tokenHash: text("token_hash").notNull().unique(),
  purpose: text("purpose", { enum: ["login", "booking", "connect_group"] }).notNull(),
  bookingId: uuid("booking_id"),
  branchId: uuid("branch_id"),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  confirmedAt: tstz("confirmed_at"),
  consumedAt: tstz("consumed_at"),
  expiresAt: tstz("expires_at").notNull(),
  ...timestamps(),
});
