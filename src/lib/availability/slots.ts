import { addMinutes } from "date-fns";
import { durationForParty, type BookingSettings } from "@/lib/booking-settings";
import { fromMinutes, toMinutes, type OpeningHours } from "@/lib/hours";
import { daysBetween, localMidnight, toLocalDate, weekdayOf } from "@/lib/time";

/**
 * Availability engine (SPEC 6.5). Pure functions: the caller loads tables and
 * blocking bookings from the database and passes them in, so this is easy to
 * test and identical on the guest site, Mini App and admin.
 */

export interface SlotTable {
  id: string;
  label: string;
  seatsMin: number;
  seatsMax: number;
  isActive: boolean;
}

/** A blocking booking's occupied range on one table: [startsAt, blockedUntil). */
export interface Block {
  tableId: string;
  startsAt: Date;
  blockedUntil: Date;
}

export interface Slot {
  /** Local "HH:MM". */
  time: string;
  startsAt: Date;
  endsAt: Date;
  blockedUntil: Date;
  /** Free fitting tables, best suggestion first. */
  tableIds: string[];
}

export interface SlotQuery {
  /** Local YYYY-MM-DD. Intervals that open on this date belong to it, even past midnight. */
  date: string;
  party: number;
  now: Date;
  hours: OpeningHours;
  settings: BookingSettings;
  tables: readonly SlotTable[];
  blocks: readonly Block[];
}

export function tableFits(table: SlotTable, party: number): boolean {
  return table.isActive && table.seatsMin <= party && party <= table.seatsMax;
}

/** Smallest table first; among equals, the one whose minimum is closest to the party. */
function byBestFit(a: SlotTable, b: SlotTable): number {
  return a.seatsMax - b.seatsMax || b.seatsMin - a.seatsMin || a.label.localeCompare(b.label, undefined, { numeric: true });
}

export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function isTableFree(tableId: string, startsAt: Date, blockedUntil: Date, blocks: readonly Block[]): boolean {
  return !blocks.some((b) => b.tableId === tableId && overlaps(startsAt, blockedUntil, b.startsAt, b.blockedUntil));
}

/** Free tables that fit, best suggestion first. */
export function freeFittingTables(params: {
  tables: readonly SlotTable[];
  party: number;
  startsAt: Date;
  blockedUntil: Date;
  blocks: readonly Block[];
}): SlotTable[] {
  const { tables, party, startsAt, blockedUntil, blocks } = params;
  return tables
    .filter((t) => tableFits(t, party) && isTableFree(t.id, startsAt, blockedUntil, blocks))
    .toSorted(byBestFit);
}

export function suggestTable(params: Parameters<typeof freeFittingTables>[0]): SlotTable | null {
  return freeFittingTables(params)[0] ?? null;
}

/** Candidate start offsets (minutes from local midnight of `date`) for a day's intervals. */
function candidateOffsets(hours: OpeningHours, date: string, settings: BookingSettings): number[] {
  const intervals = hours[weekdayOf(date)] ?? [];
  const offsets: number[] = [];
  for (const { open, close } of intervals) {
    const openMin = toMinutes(open);
    let closeMin = toMinutes(close);
    if (closeMin <= openMin) closeMin += 24 * 60; // closes after midnight
    const lastStart = closeMin - settings.lastBookingBeforeCloseMinutes;
    for (let m = openMin; m <= lastStart; m += settings.slotMinutes) offsets.push(m);
  }
  return offsets;
}

/** Bookable start times for a date and party, each with its free fitting tables. */
export function getAvailableSlots(query: SlotQuery): Slot[] {
  const { date, party, now, hours, settings, tables, blocks } = query;
  if (party < 1 || party > settings.maxPartyOnline) return [];

  const ahead = daysBetween(toLocalDate(now), date);
  if (ahead < 0 || ahead > settings.maxDaysAhead) return [];

  const earliest = addMinutes(now, settings.minNoticeMinutes);
  const duration = durationForParty(settings, party);
  const midnight = localMidnight(date);

  return candidateOffsets(hours, date, settings).flatMap((offset) => {
    const startsAt = addMinutes(midnight, offset);
    if (startsAt < earliest) return [];
    const endsAt = addMinutes(startsAt, duration);
    const blockedUntil = addMinutes(endsAt, settings.bufferMinutes);
    const free = freeFittingTables({ tables, party, startsAt, blockedUntil, blocks });
    if (free.length === 0) return [];
    return [{ time: fromMinutes(offset), startsAt, endsAt, blockedUntil, tableIds: free.map((t) => t.id) }];
  });
}
