import "server-only";
import { addDays, addHours } from "date-fns";
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, lt, ne, or, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { bookings, branches, diningTables, guests, memberships, staffInvites, users, zones } from "@/db/schema";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { toMinutes } from "@/lib/hours";
import { localMidnight, weekdayOf } from "@/lib/time";
import type { BranchAccess } from "./access";
import { summarizeBranchStats, type BranchLiveStats } from "./branch-stats";
import type { AdminBookingStatus, FloorBooking, FloorRules, FloorTable, FloorZone } from "./types";

/** Reads for the staff screens. Callers pass an access object from ./access. */

const DAY_TAIL_HOURS = 6; // bookings that start after midnight still belong to the evening

export interface DayRange {
  start: Date;
  end: Date;
}

export function dayRange(date: string): DayRange {
  const start = localMidnight(date);
  return { start, end: addHours(addDays(start, 1), DAY_TAIL_HOURS) };
}

/** Opening window of a local date as epoch ms, or null when closed / unknown. */
export function openingWindow(access: BranchAccess, date: string): { start: number; end: number } | null {
  const intervals = access.branch.hours[weekdayOf(date)] ?? [];
  if (intervals.length === 0) return null;
  const midnight = localMidnight(date).getTime();
  let start = Infinity;
  let end = -Infinity;
  for (const { open, close } of intervals) {
    const o = toMinutes(open);
    let c = toMinutes(close);
    if (c <= o) c += 24 * 60;
    start = Math.min(start, midnight + o * 60_000);
    end = Math.max(end, midnight + c * 60_000);
  }
  return { start, end };
}

export function floorRules(access: BranchAccess): FloorRules {
  const s = resolveBookingSettings(access.branch.bookingSettings);
  return {
    bufferMinutes: s.bufferMinutes,
    walkInMinMinutes: s.walkInMinMinutes,
    clearingMinutes: s.clearingMinutes,
    durationByParty: s.durationByParty,
  };
}

export async function loadLayout(branchId: string): Promise<{ zones: FloorZone[]; tables: FloorTable[] }> {
  const [zoneRows, tableRows] = await Promise.all([
    db
      .select({ id: zones.id, name: zones.name, sort: zones.sort })
      .from(zones)
      .where(eq(zones.branchId, branchId))
      .orderBy(asc(zones.sort), asc(zones.name)),
    db
      .select({
        id: diningTables.id,
        label: diningTables.label,
        zoneId: diningTables.zoneId,
        seatsMin: diningTables.seatsMin,
        seatsMax: diningTables.seatsMax,
        shape: diningTables.shape,
        x: diningTables.x,
        y: diningTables.y,
        w: diningTables.w,
        h: diningTables.h,
        isActive: diningTables.isActive,
      })
      .from(diningTables)
      .where(eq(diningTables.branchId, branchId)),
  ]);
  const tables = tableRows.toSorted((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  return { zones: zoneRows, tables };
}

const bookingColumns = {
  id: bookings.id,
  tableId: bookings.tableId,
  partySize: bookings.partySize,
  startsAt: bookings.startsAt,
  endsAt: bookings.endsAt,
  blockedUntil: bookings.blockedUntil,
  status: bookings.status,
  source: bookings.source,
  guestId: bookings.guestId,
  bookingName: bookings.guestName,
  occasion: bookings.occasion,
  note: bookings.note,
  guestConfirmed: bookings.guestConfirmed,
  seatedAt: bookings.seatedAt,
  clearedAt: bookings.clearedAt,
  guestName: guests.name,
  phone: guests.phone,
  tags: guests.tags,
  guestNotes: guests.notes,
  allergies: guests.allergies,
  visits: guests.visits,
  spend: guests.totalSpendUzs,
  guestTelegramId: guests.telegramId,
  userTelegramId: users.telegramId,
};

function bookingQuery(where: SQL | undefined, limit: number) {
  return db
    .select(bookingColumns)
    .from(bookings)
    .leftJoin(guests, eq(guests.id, bookings.guestId))
    .leftJoin(users, eq(users.id, guests.userId))
    .where(where)
    .orderBy(asc(bookings.startsAt))
    .limit(limit);
}

type BookingRow = Awaited<ReturnType<typeof bookingQuery>>[number];

function toFloorBooking(row: BookingRow, seeSpend: boolean): FloorBooking {
  return {
    id: row.id,
    tableId: row.tableId,
    partySize: row.partySize,
    startsAt: row.startsAt.getTime(),
    endsAt: row.endsAt.getTime(),
    blockedUntil: row.blockedUntil.getTime(),
    status: row.status,
    source: row.source,
    guestId: row.guestId,
    name: row.bookingName ?? row.guestName,
    phone: row.phone,
    tags: row.tags ?? [],
    guestNotes: row.guestNotes,
    allergies: row.allergies,
    visits: row.visits ?? 0,
    spendUzs: seeSpend && row.guestId ? (row.spend ?? 0) : null,
    occasion: row.occasion,
    note: row.note,
    guestConfirmed: row.guestConfirmed,
    hasTelegram: row.userTelegramId !== null || row.guestTelegramId !== null,
    seatedAt: row.seatedAt?.getTime() ?? null,
    clearedAt: row.clearedAt?.getTime() ?? null,
  };
}

async function selectBookings(where: SQL | undefined, access: BranchAccess, limit = 500): Promise<FloorBooking[]> {
  const rows = await bookingQuery(where, limit);
  return rows.map((row) => toFloorBooking(row, access.can.seeSpend));
}

/**
 * A day on the floor: bookings that overlap the local day (plus the
 * after-midnight tail), and, for today, every party still seated or clearing.
 * Expired web drafts are left out.
 */
export async function loadDayBookings(access: BranchAccess, date: string, isToday: boolean): Promise<FloorBooking[]> {
  const { start, end } = dayRange(date);
  const overlapsDay = and(lt(bookings.startsAt, end), gt(bookings.blockedUntil, start));
  const stillHere = inArray(bookings.status, ["seated", "clearing"]);
  return selectBookings(
    and(
      eq(bookings.branchId, access.branch.id),
      ne(bookings.status, "expired"),
      isToday ? or(overlapsDay, stillHere) : overlapsDay,
    ),
    access,
  );
}

/** Open requests from now on, any day (they need an answer). */
export async function loadOpenRequests(access: BranchAccess, now: Date): Promise<FloorBooking[]> {
  return selectBookings(
    and(eq(bookings.branchId, access.branch.id), eq(bookings.status, "requested"), gt(bookings.blockedUntil, now)),
    access,
    50,
  );
}

export interface BookingFilters {
  date: string;
  status: AdminBookingStatus | "all";
  q: string;
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function loadBookingsList(access: BranchAccess, filters: BookingFilters): Promise<FloorBooking[]> {
  const { start, end } = dayRange(filters.date);
  const conditions: (SQL | undefined)[] = [
    eq(bookings.branchId, access.branch.id),
    gte(bookings.startsAt, start),
    lt(bookings.startsAt, end),
    filters.status === "all" ? ne(bookings.status, "expired") : eq(bookings.status, filters.status),
  ];
  const q = filters.q.trim();
  if (q) {
    const pattern = `%${escapeLike(q)}%`;
    conditions.push(or(ilike(bookings.guestName, pattern), ilike(guests.name, pattern), ilike(guests.phone, pattern)));
  }
  return selectBookings(and(...conditions), access);
}

export interface GuestRow {
  id: string;
  name: string;
  phone: string | null;
  tags: string[];
  notes: string | null;
  allergies: string | null;
  visits: number;
  lastVisitAt: number | null;
  spendUzs: number | null;
}

export const GUEST_PAGE_SIZE = 100;

/** CRM rows of the branch's restaurant (guests belong to the brand). */
export async function searchGuests(access: BranchAccess, q: string): Promise<GuestRow[]> {
  const term = q.trim();
  const pattern = `%${escapeLike(term)}%`;
  const digits = term.replace(/\D/g, "");
  const rows = await db
    .select({
      id: guests.id,
      name: guests.name,
      phone: guests.phone,
      tags: guests.tags,
      notes: guests.notes,
      allergies: guests.allergies,
      visits: guests.visits,
      lastVisitAt: guests.lastVisitAt,
      spend: guests.totalSpendUzs,
    })
    .from(guests)
    .where(
      and(
        eq(guests.restaurantId, access.branch.restaurantId),
        term
          ? or(ilike(guests.name, pattern), digits.length >= 3 ? ilike(guests.phone, `%${digits}%`) : undefined)
          : undefined,
      ),
    )
    .orderBy(desc(guests.lastVisitAt), asc(guests.name))
    .limit(GUEST_PAGE_SIZE);
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    phone: row.phone,
    tags: row.tags,
    notes: row.notes,
    allergies: row.allergies,
    visits: row.visits,
    lastVisitAt: row.lastVisitAt?.getTime() ?? null,
    spendUzs: access.can.seeSpend ? row.spend : null,
  }));
}

/**
 * Live floor stats for every branch on the `/admin` picker, fetched in two
 * batched queries (tables + today's active/open bookings).
 */
export async function loadBranchPickerStats(
  branchIds: readonly string[],
  today: string,
  now: Date,
): Promise<Map<string, BranchLiveStats>> {
  const result = new Map<string, BranchLiveStats>();
  if (branchIds.length === 0) return result;

  const ids = [...branchIds];
  const { start, end } = dayRange(today);
  const overlapsToday = and(lt(bookings.startsAt, end), gt(bookings.blockedUntil, start));
  const openRequest = and(eq(bookings.status, "requested"), gt(bookings.blockedUntil, now));
  const stillHere = inArray(bookings.status, ["seated", "clearing"]);

  const [tableRows, bookingRows] = await Promise.all([
    db
      .select({ id: diningTables.id, branchId: diningTables.branchId, isActive: diningTables.isActive })
      .from(diningTables)
      .where(inArray(diningTables.branchId, ids)),
    db
      .select({
        id: bookings.id,
        branchId: bookings.branchId,
        tableId: bookings.tableId,
        partySize: bookings.partySize,
        startsAt: bookings.startsAt,
        endsAt: bookings.endsAt,
        blockedUntil: bookings.blockedUntil,
        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          inArray(bookings.branchId, ids),
          ne(bookings.status, "expired"),
          or(overlapsToday, openRequest, stillHere),
        ),
      ),
  ]);

  const tablesByBranch = Map.groupBy(tableRows, (r) => r.branchId);
  const bookingsByBranch = Map.groupBy(bookingRows, (r) => r.branchId);
  const nowMs = now.getTime();
  for (const branchId of ids) {
    const branchTables = tablesByBranch.get(branchId) ?? [];
    const branchBookings = (bookingsByBranch.get(branchId) ?? []).map((b) => ({
      id: b.id,
      tableId: b.tableId,
      partySize: b.partySize,
      startsAt: b.startsAt.getTime(),
      endsAt: b.endsAt.getTime(),
      blockedUntil: b.blockedUntil.getTime(),
      status: b.status,
    }));
    result.set(branchId, summarizeBranchStats(branchTables, branchBookings, nowMs));
  }
  return result;
}

export interface TeamMemberRow {
  id: string;
  userId: string;
  name: string;
  telegramUsername: string | null;
  role: "owner" | "manager" | "host";
  status: "invited" | "active" | "disabled";
  branchIds: string[];
}

export interface PendingInviteRow {
  id: string;
  role: "owner" | "manager" | "host";
  branchIds: string[];
  expiresAt: number;
}

export interface TeamData {
  members: TeamMemberRow[];
  invites: PendingInviteRow[];
  branches: { id: string; name: string }[];
}

/** Staff members and open invites for a restaurant (owner-only screen). */
export async function loadTeam(restaurantId: string, now: Date): Promise<TeamData> {
  const [memberRows, inviteRows, branchRows] = await Promise.all([
    db
      .select({
        id: memberships.id,
        userId: memberships.userId,
        name: users.name,
        telegramUsername: users.telegramUsername,
        role: memberships.role,
        status: memberships.status,
        branchIds: memberships.branchIds,
      })
      .from(memberships)
      .innerJoin(users, eq(users.id, memberships.userId))
      .where(eq(memberships.restaurantId, restaurantId))
      .orderBy(asc(memberships.createdAt)),
    db
      .select({
        id: staffInvites.id,
        role: staffInvites.role,
        branchIds: staffInvites.branchIds,
        expiresAt: staffInvites.expiresAt,
      })
      .from(staffInvites)
      .where(
        and(
          eq(staffInvites.restaurantId, restaurantId),
          isNull(staffInvites.acceptedAt),
          isNull(staffInvites.revokedAt),
          gt(staffInvites.expiresAt, now),
        ),
      )
      .orderBy(desc(staffInvites.createdAt)),
    db
      .select({ id: branches.id, name: branches.name })
      .from(branches)
      .where(eq(branches.restaurantId, restaurantId))
      .orderBy(asc(branches.name)),
  ]);

  return {
    members: memberRows,
    invites: inviteRows.map((i) => ({ ...i, expiresAt: i.expiresAt.getTime() })),
    branches: branchRows,
  };
}
