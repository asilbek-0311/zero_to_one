import { z } from "zod";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { createLinkToken, LINK_PREFIX } from "@/lib/auth/link-tokens";
import { createBooking, NoTableAvailableError, TableTakenError } from "@/lib/bookings/create";
import { DRAFT_RATE_LIMIT, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { isoDateSchema, partySchema, slugSchema, timeSchema } from "@/lib/restaurants/params";
import { OCCASIONS } from "@/lib/restaurants/presentation";
import { loadBranchSlots, type BranchForSlots } from "@/lib/restaurants/slots-loader";

/**
 * Web booking draft (SPEC-MVP 2, steps 1–3).
 *
 * The guest picks a slot without signing in. We create a `pending` booking
 * that holds a table for `holdMinutes`, plus a one-time `booking` link token.
 * The guest opens `t.me/<bot>?start=bk_<token>`; the bot verifies the phone
 * and turns the draft into a real booking. The page polls the booking status,
 * authorised by the token, which lives only in an httpOnly cookie scoped to
 * that booking's status route.
 */

export const DRAFT_COOKIE = "jb_bk";
/** Keep the cookie a while past the hold so a late confirmation still shows. */
export const DRAFT_COOKIE_TTL_MS = 60 * 60 * 1000;

export function draftStatusPath(bookingId: string): string {
  return `/api/bookings/${bookingId}/status`;
}

export const draftInputSchema = z.object({
  slug: slugSchema,
  date: isoDateSchema,
  time: timeSchema,
  party: partySchema,
  name: z.string().trim().min(1).max(80),
  occasion: z.enum(OCCASIONS).optional(),
  note: z.string().trim().max(300).optional(),
  /** Honeypot: hidden from people, bots fill it in. Must stay empty. */
  website: z.string().max(0).optional(),
});
export type DraftInput = z.infer<typeof draftInputSchema>;

export type DraftErrorCode = "invalid" | "rate_limited" | "slot_unavailable";

export type DraftResult =
  | { ok: true; bookingId: string; token: string; botUrl: string; expiresAt: Date }
  | { ok: false; code: DraftErrorCode; retryAfterSeconds?: number };

type Database = NodePgDatabase<typeof schema>;

export interface CreateDraftContext {
  /** The branch the slug resolved to (published). */
  branch: BranchForSlots;
  botUsername: string;
  /** Client IP, only ever stored hashed. */
  ip: string;
  now?: Date;
}

/** Parse raw form input. Empty optional strings count as missing. */
export function parseDraftInput(raw: unknown): DraftInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const cleaned = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, value === "" && key !== "website" ? undefined : value]),
  );
  const parsed = draftInputSchema.safeParse(cleaned);
  return parsed.success ? parsed.data : null;
}

export function bookingDeepLink(botUsername: string, token: string): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(`${LINK_PREFIX.booking}${token}`)}`;
}

export async function createBookingDraft(
  db: Database,
  input: DraftInput,
  { branch, botUsername, ip, now = new Date() }: CreateDraftContext,
): Promise<DraftResult> {
  const limit = await hitRateLimit(db, rateLimitKey("draft", ip), DRAFT_RATE_LIMIT, now);
  if (!limit.allowed) return { ok: false, code: "rate_limited", retryAfterSeconds: limit.retryAfterSeconds };

  // Re-check hours, notice, days ahead and party limits on the server.
  const slots = await loadBranchSlots(db, branch, { date: input.date, party: input.party, now });
  const slot = slots.find((s) => s.time === input.time);
  if (!slot) return { ok: false, code: "slot_unavailable" };

  let bookingId: string;
  let holdEndsAt: Date | null;
  try {
    const booking = await createBooking(db, {
      branchId: branch.id,
      partySize: input.party,
      startsAt: slot.startsAt,
      status: "pending",
      source: "web",
      guestName: input.name,
      occasion: input.occasion,
      note: input.note,
      now,
    });
    bookingId = booking.id;
    holdEndsAt = booking.expiresAt;
  } catch (error) {
    if (error instanceof NoTableAvailableError || error instanceof TableTakenError) {
      return { ok: false, code: "slot_unavailable" };
    }
    throw error;
  }

  const link = await createLinkToken(db, { purpose: "booking", bookingId, now });
  const expiresAt = holdEndsAt && holdEndsAt < link.expiresAt ? holdEndsAt : link.expiresAt;
  return { ok: true, bookingId, token: link.token, botUrl: bookingDeepLink(botUsername, link.token), expiresAt };
}
