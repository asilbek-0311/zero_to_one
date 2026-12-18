import { and, eq, ne } from "drizzle-orm";
import { memberships, users } from "@/db/schema";
import { normalizePhone } from "./phone";
import type { MembershipGrant } from "./permissions";
import type { AuthDb, User } from "./types";

export interface TelegramProfile {
  telegramId: number;
  firstName: string;
  lastName?: string | null;
  username?: string | null;
  languageCode?: string | null;
}

export class InvalidPhoneError extends Error {
  constructor() {
    super("Phone number is not valid");
    this.name = "InvalidPhoneError";
  }
}

export class PhoneInUseError extends Error {
  constructor() {
    super("This phone number belongs to another account");
    this.name = "PhoneInUseError";
  }
}

const SUPPORTED_LOCALES = ["uz", "ru", "en"] as const;
type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Map Telegram's IETF `language_code` (e.g. `ru`, `uz-Latn`, `en-US`) to an app locale. */
export function localeFromLanguageCode(code: string | null | undefined): Locale {
  const base = code?.toLowerCase().split("-")[0];
  return SUPPORTED_LOCALES.find((l) => l === base) ?? "uz";
}

function displayName({ firstName, lastName }: TelegramProfile): string {
  return [firstName, lastName].filter(Boolean).join(" ").trim() || "Telegram user";
}

/**
 * Find or create the user for a verified Telegram identity (bot update sender
 * or validated Mini App initData). Only pass ids from those sources.
 * Name and locale are set on first sign-in only, so later edits in the app
 * are kept; the Telegram username is refreshed every time.
 */
export async function upsertTelegramUser(db: AuthDb, profile: TelegramProfile): Promise<User> {
  const [user] = await db
    .insert(users)
    .values({
      telegramId: profile.telegramId,
      name: displayName(profile),
      telegramUsername: profile.username ?? null,
      locale: localeFromLanguageCode(profile.languageCode),
    })
    .onConflictDoUpdate({
      target: users.telegramId,
      set: { telegramUsername: profile.username ?? null, updatedAt: new Date() },
    })
    .returning();
  return user;
}

/**
 * Store a verified phone on the user.
 *
 * SECURITY: the caller must only pass a phone from a Telegram `contact`
 * message (or Mini App `requestContact`) where `contact.user_id` equals the
 * sender's Telegram id, and the sender is this user. Otherwise anyone could
 * attach someone else's phone to their account (SPEC-MVP 2, step 4).
 */
export async function setVerifiedPhone(db: AuthDb, userId: string, rawPhone: string): Promise<User> {
  const phone = normalizePhone(rawPhone);
  if (!phone) throw new InvalidPhoneError();

  const [taken] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.phone, phone), ne(users.id, userId)))
    .limit(1);
  if (taken) throw new PhoneInUseError();

  let user: User | undefined;
  try {
    [user] = await db.update(users).set({ phone }).where(eq(users.id, userId)).returning();
  } catch (error) {
    // Lost a race with another account claiming the same phone.
    if (isUniqueViolation(error)) throw new PhoneInUseError();
    throw error;
  }
  if (!user) throw new Error(`setVerifiedPhone: user ${userId} not found`);
  return user;
}

function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    if (typeof current === "object" && "code" in current && current.code === "23505") return true;
    current = current instanceof Error ? current.cause : undefined;
  }
  return false;
}

/** All memberships of a user (any status; permissions ignore non-active ones), for building an AuthContext. */
export async function loadMemberships(db: AuthDb, userId: string): Promise<MembershipGrant[]> {
  return db
    .select({
      restaurantId: memberships.restaurantId,
      branchIds: memberships.branchIds,
      role: memberships.role,
      status: memberships.status,
    })
    .from(memberships)
    .where(eq(memberships.userId, userId));
}
