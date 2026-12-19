import { z } from "zod";
import { isoDateSchema, timeSchema } from "@/lib/restaurants/params";

/**
 * Input schemas for staff booking actions. Kept out of the "use server" file
 * so they can be unit tested; dates and times must be real calendar values.
 */
export const rescheduleSchema = z.object({
  bookingId: z.uuid(),
  date: isoDateSchema,
  time: timeSchema,
});

export const phoneBookingSchema = z.object({
  branchId: z.uuid(),
  guestName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional(),
  partySize: z.number().int().min(1).max(100),
  date: isoDateSchema,
  time: timeSchema,
  tableId: z.uuid().optional(),
  note: z.string().trim().max(1000).optional(),
  override: z.boolean().default(false),
});
