import { and, eq, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { finalizeDraft, type FinalizeFailure } from "./finalize-draft";
import { InvalidTransitionError } from "./state-machine";
import { BookingNotFoundError, transitionBooking } from "./transition";

type Database = NodePgDatabase<typeof schema>;

/**
 * Confirm a web draft inside the Telegram Mini App (SPEC-MVP 2, step 7).
 *
 * The guest is signed in through validated initData, so the "Confirm in
 * Telegram" deep link is skipped. Authorisation: the draft must have been
 * created by this same signed-in user (`created_by_user_id`, set by
 * createBookingDraft when a session exists). The phone still has to be a
 * verified Telegram contact; finalizeDraft refuses with `phone_required`.
 */

export type InAppConfirmFailure =
  | "not_found"
  /** The draft belongs to another user or to nobody (anonymous web draft). */
  | "forbidden"
  | Exclude<FinalizeFailure, "not_found" | "user_not_found">;

export type InAppConfirmResult =
  | { ok: true; status: "requested" | "confirmed"; bookingId: string; recreated: boolean }
  | { ok: false; reason: InAppConfirmFailure };

async function ownerOf(db: Database, bookingId: string): Promise<{ createdByUserId: string | null } | null> {
  const [row] = await db
    .select({ createdByUserId: schema.bookings.createdByUserId })
    .from(schema.bookings)
    .where(eq(schema.bookings.id, bookingId))
    .limit(1);
  return row ?? null;
}

export async function confirmDraftForUser(
  db: Database,
  { bookingId, userId, now = new Date() }: { bookingId: string; userId: string; now?: Date },
): Promise<InAppConfirmResult> {
  const owner = await ownerOf(db, bookingId);
  if (!owner) return { ok: false, reason: "not_found" };
  if (owner.createdByUserId !== userId) return { ok: false, reason: "forbidden" };

  const result = await finalizeDraft(db, { bookingId, userId, now });
  if (result.ok) return { ok: true, status: result.status, bookingId: result.booking.id, recreated: result.recreated };
  if (result.reason === "not_found" || result.reason === "user_not_found") return { ok: false, reason: "not_found" };
  return { ok: false, reason: result.reason };
}

/**
 * "Change" on the Mini App confirm screen: release this user's own pending
 * draft and expire its unused deep link. Returns true when a hold was released.
 */
export async function releaseDraftForUser(
  db: Database,
  { bookingId, userId, now = new Date() }: { bookingId: string; userId: string; now?: Date },
): Promise<boolean> {
  const owner = await ownerOf(db, bookingId);
  if (!owner || owner.createdByUserId !== userId) return false;
  try {
    await transitionBooking(db, {
      bookingId,
      to: "expired",
      actor: { type: "guest", userId },
      reason: "draft_changed_in_app",
      now,
    });
  } catch (error) {
    if (error instanceof InvalidTransitionError || error instanceof BookingNotFoundError) return false;
    throw error;
  }
  await db
    .update(schema.telegramLinkTokens)
    .set({ expiresAt: now })
    .where(and(eq(schema.telegramLinkTokens.bookingId, bookingId), isNull(schema.telegramLinkTokens.confirmedAt)));
  return true;
}
