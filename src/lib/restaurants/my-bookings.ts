import { and, desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { resolveBookingSettings } from "@/lib/booking-settings";

/**
 * A signed-in guest's own bookings (`/me`). Ownership is through the CRM
 * row: bookings.guest_id -> guests.user_id = the session user.
 */

type Database = Pick<NodePgDatabase<typeof schema>, "select">;

const { bookings, guests, branches, restaurants, diningTables } = schema;

const myBookingColumns = {
  id: bookings.id,
  status: bookings.status,
  startsAt: bookings.startsAt,
  endsAt: bookings.endsAt,
  partySize: bookings.partySize,
  guestName: bookings.guestName,
  occasion: bookings.occasion,
  tableLabel: diningTables.label,
  branchSlug: branches.slug,
  branchName: branches.name,
  branchPhone: branches.phone,
  addressUz: branches.addressUz,
  addressRu: branches.addressRu,
  addressEn: branches.addressEn,
  lat: branches.lat,
  lng: branches.lng,
  restaurantSlug: restaurants.slug,
  bookingSettings: branches.bookingSettings,
};

export interface MyBooking {
  id: string;
  status: BookingStatus;
  startsAt: Date;
  endsAt: Date;
  partySize: number;
  guestName: string | null;
  occasion: string | null;
  tableLabel: string | null;
  branchSlug: string;
  branchName: string;
  branchPhone: string | null;
  addressUz: string | null;
  addressRu: string | null;
  addressEn: string | null;
  lat: number | null;
  lng: number | null;
  restaurantSlug: string;
  cancelCutoffMinutes: number;
}

/** Statuses a guest may cancel online, before the cutoff. */
export const GUEST_CANCELLABLE: readonly BookingStatus[] = ["requested", "confirmed"];

const UPCOMING: readonly BookingStatus[] = ["pending", "requested", "confirmed", "seated", "clearing"];

export async function listMyBookings(db: Database, userId: string, limit = 50): Promise<MyBooking[]> {
  const rows = await db
    .select(myBookingColumns)
    .from(bookings)
    .innerJoin(guests, eq(guests.id, bookings.guestId))
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
    .where(eq(guests.userId, userId))
    .orderBy(desc(bookings.startsAt))
    .limit(limit);

  return rows.map(({ bookingSettings, ...row }) => ({
    ...row,
    cancelCutoffMinutes: resolveBookingSettings(bookingSettings).cancelCutoffMinutes,
  }));
}

/** Split into upcoming (soonest first) and past (latest first). */
export function splitBookings(list: readonly MyBooking[], now: Date): { upcoming: MyBooking[]; past: MyBooking[] } {
  const upcoming = list
    .filter((b) => UPCOMING.includes(b.status) && (b.startsAt >= now || b.status === "seated" || b.status === "clearing"))
    .toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const ids = new Set(upcoming.map((b) => b.id));
  const past = list.filter((b) => !ids.has(b.id));
  return { upcoming, past };
}

export type CancelCheck = "ok" | "not_cancellable" | "too_late";

/** Whether the guest may cancel online now (SPEC 5.4: up to the branch cutoff). */
export function canGuestCancel(
  booking: Pick<MyBooking, "status" | "startsAt" | "cancelCutoffMinutes">,
  now: Date,
): CancelCheck {
  if (!GUEST_CANCELLABLE.includes(booking.status)) return "not_cancellable";
  const minutesLeft = (booking.startsAt.getTime() - now.getTime()) / 60_000;
  return minutesLeft >= booking.cancelCutoffMinutes ? "ok" : "too_late";
}

/** One booking of this user, for the cancel action; null if not theirs. */
export async function findMyBooking(db: Database, userId: string, bookingId: string): Promise<MyBooking | null> {
  const [row] = await db
    .select(myBookingColumns)
    .from(bookings)
    .innerJoin(guests, eq(guests.id, bookings.guestId))
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
    .where(and(eq(bookings.id, bookingId), eq(guests.userId, userId)))
    .limit(1);
  if (!row) return null;
  const { bookingSettings, ...rest } = row;
  return { ...rest, cancelCutoffMinutes: resolveBookingSettings(bookingSettings).cancelCutoffMinutes };
}
