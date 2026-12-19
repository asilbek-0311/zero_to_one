import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { bookings, branches, diningTables, guests, restaurants } from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { localMidnight, toLocalDate } from "@/lib/time";
import {
  sortPlatformBookings,
  type PlatformBookingFilters,
  type PlatformBookingRow,
  type PlatformBookingStats,
  type PlatformBranchOption,
} from "./booking-filters";

export {
  parsePlatformBookingFilters,
  sortPlatformBookings,
  type PlatformBookingFilters,
  type PlatformBookingFilterStatus,
  type PlatformBookingRow,
  type PlatformBookingStats,
  type PlatformBranchOption,
} from "./booking-filters";

const DAY_MS = 24 * 3_600_000;
const VISIBLE_STATUSES: readonly BookingStatus[] = [
  "requested",
  "confirmed",
  "seated",
  "clearing",
  "completed",
  "declined",
  "cancelled",
  "no_show",
];

export async function countPendingPlatformBookings(): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(bookings)
    .where(eq(bookings.status, "requested"));
  return row?.count ?? 0;
}

export async function platformBookingStats(now: Date = new Date()): Promise<PlatformBookingStats> {
  const start = localMidnight(toLocalDate(now));
  const end = new Date(start.getTime() + DAY_MS);
  const [row] = await db
    .select({
      pending: sql<number>`count(*) filter (where ${bookings.status} = 'requested')::int`,
      confirmedToday: sql<number>`count(*) filter (where ${bookings.status} in ('confirmed', 'seated', 'completed') and ${bookings.startsAt} >= ${start} and ${bookings.startsAt} < ${end})::int`,
      upcomingTotal: sql<number>`count(*) filter (where ${bookings.status} in ('requested', 'confirmed', 'seated') and ${bookings.startsAt} >= ${now})::int`,
    })
    .from(bookings);
  return {
    pending: row?.pending ?? 0,
    confirmedToday: row?.confirmedToday ?? 0,
    upcomingTotal: row?.upcomingTotal ?? 0,
  };
}

export async function listPlatformBranchOptions(): Promise<PlatformBranchOption[]> {
  const rows = await db
    .select({
      id: branches.id,
      name: branches.name,
      slug: branches.slug,
      staffChatId: branches.staffChatId,
      restaurantName: restaurants.name,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .orderBy(asc(restaurants.name), asc(branches.name));

  return rows.map(({ staffChatId, ...rest }) => ({ ...rest, hasStaffChat: staffChatId !== null }));
}

export async function listPlatformBookings(
  filters: PlatformBookingFilters,
  now: Date = new Date(),
  limit = 150,
): Promise<PlatformBookingRow[]> {
  const conditions = [inArray(bookings.status, [...VISIBLE_STATUSES])];
  if (filters.status === "requested") conditions.push(eq(bookings.status, "requested"));
  else if (filters.status === "confirmed") conditions.push(inArray(bookings.status, ["confirmed", "seated"]));
  if (filters.branchId) conditions.push(eq(bookings.branchId, filters.branchId));

  if (filters.status !== "requested") {
    conditions.push(gte(bookings.startsAt, new Date(now.getTime() - 7 * DAY_MS)));
  } else {
    conditions.push(gte(bookings.startsAt, new Date(now.getTime() - DAY_MS)));
  }
  conditions.push(lt(bookings.startsAt, new Date(now.getTime() + 365 * DAY_MS)));

  const raw = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      startsAt: bookings.startsAt,
      partySize: bookings.partySize,
      guestName: bookings.guestName,
      crmName: guests.name,
      guestPhone: guests.phone,
      occasion: bookings.occasion,
      note: bookings.note,
      tableLabel: diningTables.label,
      branchId: branches.id,
      branchSlug: branches.slug,
      branchName: branches.name,
      branchPhone: branches.phone,
      bookingVia: branches.bookingVia,
      staffChatId: branches.staffChatId,
      restaurantId: restaurants.id,
      restaurantName: restaurants.name,
      createdAt: bookings.createdAt,
    })
    .from(bookings)
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .leftJoin(guests, eq(guests.id, bookings.guestId))
    .leftJoin(diningTables, eq(diningTables.id, bookings.tableId))
    .where(and(...conditions))
    .orderBy(desc(bookings.createdAt))
    .limit(limit);

  let mapped: PlatformBookingRow[] = raw.map((r) => ({
    id: r.id,
    status: r.status,
    startsAt: r.startsAt.toISOString(),
    partySize: r.partySize,
    guestName: r.guestName ?? r.crmName ?? null,
    guestPhone: r.guestPhone ?? null,
    occasion: r.occasion ?? null,
    note: r.note ?? null,
    tableLabel: r.tableLabel ?? null,
    branchId: r.branchId,
    branchSlug: r.branchSlug,
    branchName: r.branchName,
    branchPhone: r.branchPhone ?? null,
    bookingVia: r.bookingVia,
    hasStaffChat: r.staffChatId !== null,
    restaurantId: r.restaurantId,
    restaurantName: r.restaurantName,
    createdAt: r.createdAt.toISOString(),
  }));

  if (filters.q) {
    const needle = filters.q.toLowerCase();
    mapped = mapped.filter((r) =>
      [r.guestName, r.guestPhone, r.restaurantName, r.branchName, r.note]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle)),
    );
  }

  return sortPlatformBookings(mapped, now.getTime());
}
