"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import { scheduleNotificationDispatch } from "@/lib/notifications/dispatch-now";
import { canGuestCancel, findMyBooking } from "@/lib/restaurants/my-bookings";

export type CancelResult = { ok: true } | { ok: false; code: "unauthorized" | "not_found" | "too_late" | "error" };

const bookingIdSchema = z.uuid();

/** Guest cancels their own booking from /me, up to the branch cutoff (SPEC 5.4). */
export async function cancelMyBookingAction(bookingId: unknown): Promise<CancelResult> {
  const id = bookingIdSchema.safeParse(bookingId);
  if (!id.success) return { ok: false, code: "not_found" };

  const user = await getCurrentUser();
  if (!user) return { ok: false, code: "unauthorized" };

  // Ownership: the booking's CRM guest must be linked to this user.
  const booking = await findMyBooking(db, user.id, id.data);
  if (!booking) return { ok: false, code: "not_found" };

  const check = canGuestCancel(booking, new Date());
  if (check !== "ok") return { ok: false, code: check === "too_late" ? "too_late" : "not_found" };

  try {
    await transitionBooking(db, { bookingId: booking.id, to: "cancelled", actor: { type: "guest", userId: user.id } });
  } catch (error) {
    if (error instanceof InvalidTransitionError || error instanceof BookingNotFoundError) {
      return { ok: false, code: "error" };
    }
    throw error;
  }
  scheduleNotificationDispatch();
  refresh();
  return { ok: true };
}
