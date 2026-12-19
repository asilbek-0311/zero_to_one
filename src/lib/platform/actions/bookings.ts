"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { bookings } from "@/db/schema";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { BookingNotFoundError, transitionBooking } from "@/lib/bookings/transition";
import { scheduleNotificationDispatch } from "@/lib/notifications/dispatch-now";
import { canMarkArrival } from "@/lib/platform/booking-filters";
import { fail, requirePlatformAdmin } from "./shared";

const schema = z.object({
  bookingId: z.uuid(),
  to: z.enum(["confirmed", "declined", "cancelled", "seated", "no_show"]),
});

export type PlatformBookingActionResult =
  | { ok: true }
  | { ok: false; error: "forbidden" | "invalid" | "not_found" | "already_handled" | "unknown" };

/**
 * Confirm, decline, or cancel a booking from `/platform/bookings`, or say
 * whether the guest came (`seated`, `no_show`) once the time is near.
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
    if (parsed.data.to === "seated" || parsed.data.to === "no_show") {
      const [booking] = await db
        .select({ status: bookings.status, startsAt: bookings.startsAt })
        .from(bookings)
        .where(eq(bookings.id, parsed.data.bookingId));
      if (!booking) return { ok: false, error: "not_found" };
      if (!canMarkArrival(booking, Date.now())) return { ok: false, error: "already_handled" };
    }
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
