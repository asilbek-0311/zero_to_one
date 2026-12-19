"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import { scheduleNotificationDispatch } from "@/lib/notifications/dispatch-now";
import { fail, requirePlatformAdmin } from "./shared";

const schema = z.object({
  bookingId: z.uuid(),
  to: z.enum(["confirmed", "declined", "cancelled"]),
});

export type PlatformBookingActionResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "invalid" | "not_found" | "already_handled" | "unknown" };

/**
 * Confirm, decline, or cancel a booking from `/platform/bookings`.
 * Always goes through `transitionBooking` and dispatches the guest's Telegram
 * notification immediately.
 */
export async function platformTransitionBookingAction(
  input: z.input<typeof schema>,
): Promise<PlatformBookingActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };

  const admin = await requirePlatformAdmin();
  if (!admin) return { ok: false, error: "forbidden" };

  try {
    await transitionBooking(db, {
      bookingId: parsed.data.bookingId,
      to: parsed.data.to,
      actor: { type: "staff", userId: admin.id },
      reason: "platform_admin",
    });
  } catch (error) {
    if (error instanceof BookingNotFoundError) return { ok: false, error: "not_found" };
    if (error instanceof InvalidTransitionError) return { ok: false, error: "already_handled" };
    fail(error, "platformTransitionBooking");
    return { ok: false, error: "unknown" };
  }

  scheduleNotificationDispatch();
  revalidatePath("/platform", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true };
}
