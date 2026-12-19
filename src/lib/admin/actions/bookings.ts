"use server";

import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { bookingEvents, bookings, guests } from "@/db/schema";
import { normalizePhone } from "@/lib/auth/phone";
import { InvalidPhoneError } from "@/lib/auth/users";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { createBooking } from "@/lib/bookings/create";
import { moveBookingTable } from "@/lib/bookings/move-table";
import { rescheduleBooking } from "@/lib/bookings/reschedule";
import { sendManualReminder } from "@/lib/bookings/send-reminder";
import { transitionBooking } from "@/lib/bookings/transition";
import { localDateTime } from "@/lib/time";
import { loadBranchAccessById, type BranchAccess } from "../access";
import type { ActionResult } from "../types";
import { walkInDuration } from "../walk-in";
import { fail, forbidden, invalid, revalidateBranch } from "./shared";

const uuid = z.uuid();

/** Load the booking's branch from the database and check the caller's access there. */
async function accessForBooking(bookingId: string): Promise<BranchAccess | null> {
  const [row] = await db.select({ branchId: bookings.branchId }).from(bookings).where(eq(bookings.id, bookingId));
  return row ? loadBranchAccessById(row.branchId) : null;
}

const STAFF_TARGETS = ["confirmed", "declined", "seated", "clearing", "completed", "cancelled", "no_show"] as const;

const statusSchema = z.object({
  bookingId: uuid,
  to: z.enum(STAFF_TARGETS),
  reason: z.string().trim().max(300).optional(),
});

/** Every staff status change goes through transitionBooking (state machine, audit, messages). */
export async function changeBookingStatus(input: z.input<typeof statusSchema>): Promise<ActionResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await accessForBooking(parsed.data.bookingId);
  if (!access) return forbidden();
  try {
    await transitionBooking(db, {
      bookingId: parsed.data.bookingId,
      to: parsed.data.to,
      actor: { type: "staff", userId: access.userId },
      reason: parsed.data.reason || undefined,
    });
  } catch (error) {
    return fail(error, "changeBookingStatus");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const moveSchema = z.object({ bookingId: uuid, tableId: uuid, override: z.boolean().default(false) });

export async function moveBooking(input: z.input<typeof moveSchema>): Promise<ActionResult> {
  const parsed = moveSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await accessForBooking(parsed.data.bookingId);
  if (!access) return forbidden();
  try {
    await moveBookingTable(db, {
      bookingId: parsed.data.bookingId,
      toTableId: parsed.data.tableId,
      actorUserId: access.userId,
      allowAnySize: parsed.data.override,
    });
  } catch (error) {
    return fail(error, "moveBooking");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const rescheduleSchema = z.object({
  bookingId: uuid,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

/** Move a booking to a different date/time on the same table (no overlaps). */
export async function rescheduleBookingAction(input: z.input<typeof rescheduleSchema>): Promise<ActionResult> {
  const parsed = rescheduleSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await accessForBooking(parsed.data.bookingId);
  if (!access) return forbidden();
  try {
    await rescheduleBooking(db, {
      bookingId: parsed.data.bookingId,
      startsAt: localDateTime(parsed.data.date, parsed.data.time),
      actorUserId: access.userId,
    });
  } catch (error) {
    return fail(error, "rescheduleBookingAction");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const remindSchema = z.object({ bookingId: uuid });

/** Queue a manual Telegram reminder for a confirmed booking (SPEC §6.3). */
export async function sendBookingReminder(input: z.input<typeof remindSchema>): Promise<ActionResult> {
  const parsed = remindSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await accessForBooking(parsed.data.bookingId);
  if (!access) return forbidden();
  try {
    await sendManualReminder(db, {
      bookingId: parsed.data.bookingId,
      actorUserId: access.userId,
    });
  } catch (error) {
    return fail(error, "sendBookingReminder");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const noteSchema = z.object({ bookingId: uuid, note: z.string().trim().max(1000) });

export async function updateBookingNote(input: z.input<typeof noteSchema>): Promise<ActionResult> {
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await accessForBooking(parsed.data.bookingId);
  if (!access) return forbidden();
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(bookings)
        .set({ note: parsed.data.note || null })
        .where(eq(bookings.id, parsed.data.bookingId));
      await tx.insert(bookingEvents).values({
        bookingId: parsed.data.bookingId,
        type: "note_updated",
        actorUserId: access.userId,
      });
    });
  } catch (error) {
    return fail(error, "updateBookingNote");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const walkInSchema = z.object({
  branchId: uuid,
  tableId: uuid,
  partySize: z.number().int().min(1).max(100),
  guestName: z.string().trim().max(120).optional(),
  override: z.boolean().default(false),
});

/** Seat a walk-in now. Length: see walkInDuration (never below walkInMinMinutes). */
export async function createWalkIn(input: z.input<typeof walkInSchema>): Promise<ActionResult> {
  const parsed = walkInSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await loadBranchAccessById(parsed.data.branchId);
  if (!access) return forbidden();

  const now = new Date();
  const settings = resolveBookingSettings(access.branch.bookingSettings);
  try {
    const nextStart = await nextBlockingStart(parsed.data.tableId, now);
    const duration = walkInDuration({
      rules: settings,
      party: parsed.data.partySize,
      now: now.getTime(),
      nextStart: nextStart?.getTime() ?? null,
    });
    await createBooking(db, {
      branchId: access.branch.id,
      tableId: parsed.data.tableId,
      partySize: parsed.data.partySize,
      startsAt: now,
      now,
      status: "seated",
      source: "walk_in",
      guestName: parsed.data.guestName || undefined,
      durationMinutes: duration,
      allowAnySize: parsed.data.override,
      createdByUserId: access.userId,
    });
  } catch (error) {
    return fail(error, "createWalkIn");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

async function nextBlockingStart(tableId: string, after: Date): Promise<Date | null> {
  const [row] = await db
    .select({ startsAt: bookings.startsAt })
    .from(bookings)
    .where(
      and(
        eq(bookings.tableId, tableId),
        inArray(bookings.status, ["pending", "requested", "confirmed"]),
        gt(bookings.startsAt, after),
      ),
    )
    .orderBy(asc(bookings.startsAt))
    .limit(1);
  return row?.startsAt ?? null;
}

const phoneBookingSchema = z.object({
  branchId: uuid,
  guestName: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(40).optional(),
  partySize: z.number().int().min(1).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  tableId: uuid.optional(),
  note: z.string().trim().max(1000).optional(),
  override: z.boolean().default(false),
});

/** A booking taken by phone (or in person) for any day: confirmed straight away. */
export async function createPhoneBooking(input: z.input<typeof phoneBookingSchema>): Promise<ActionResult> {
  const parsed = phoneBookingSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const data = parsed.data;
  const access = await loadBranchAccessById(data.branchId);
  if (!access) return forbidden();

  try {
    const phone = data.phone ? normalizePhone(data.phone) : null;
    if (data.phone && !phone) throw new InvalidPhoneError();
    const guestId = await findOrCreateGuest(access, data.guestName, phone);
    await createBooking(db, {
      branchId: access.branch.id,
      tableId: data.tableId,
      partySize: data.partySize,
      startsAt: localDateTime(data.date, data.time),
      status: "confirmed",
      source: "phone",
      guestId,
      guestName: data.guestName,
      note: data.note || undefined,
      allowAnySize: data.override,
      createdByUserId: access.userId,
    });
  } catch (error) {
    return fail(error, "createPhoneBooking");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

/** CRM row per restaurant and phone (F5); without a phone a new row each time. */
async function findOrCreateGuest(access: BranchAccess, name: string, phone: string | null): Promise<string> {
  const restaurantId = access.branch.restaurantId;
  if (phone) {
    const [existing] = await db
      .select({ id: guests.id })
      .from(guests)
      .where(and(eq(guests.restaurantId, restaurantId), eq(guests.phone, phone)));
    if (existing) return existing.id;
  }
  const [created] = await db
    .insert(guests)
    .values({ restaurantId, branchId: access.branch.id, name, phone })
    .onConflictDoNothing()
    .returning({ id: guests.id });
  if (created) return created.id;
  // Lost a race with another insert for the same phone.
  const [row] = await db
    .select({ id: guests.id })
    .from(guests)
    .where(and(eq(guests.restaurantId, restaurantId), eq(guests.phone, phone as string)));
  return row.id;
}
