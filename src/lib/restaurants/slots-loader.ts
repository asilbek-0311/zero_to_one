import { addDays } from "date-fns";
import { and, gt, inArray, isNotNull, lt } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { BLOCKING_STATUSES } from "@/db/schema/enums";
import { getAvailableSlots, type Block, type Slot, type SlotTable } from "@/lib/availability/slots";
import { resolveBookingSettings, type BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";
import { localMidnight } from "@/lib/time";

/**
 * Live availability for the guest site. Never cached: blocks change with
 * every booking. The database is a parameter so this runs in tests too.
 */

type Database = Pick<NodePgDatabase<typeof schema>, "select">;

export interface BranchForSlots {
  id: string;
  hours: OpeningHours;
  bookingSettings: unknown;
  tables: readonly SlotTable[];
}

export interface BranchBlock extends Block {
  branchId: string;
}

/**
 * Blocking bookings that touch the service day of `date` (local midnight
 * up to 48 h later, so intervals that close after midnight are covered).
 */
export async function loadBlocks(db: Database, branchIds: readonly string[], date: string): Promise<BranchBlock[]> {
  if (branchIds.length === 0) return [];
  const from = localMidnight(date);
  const to = addDays(from, 2);
  const b = schema.bookings;
  const rows = await db
    .select({ branchId: b.branchId, tableId: b.tableId, startsAt: b.startsAt, blockedUntil: b.blockedUntil })
    .from(b)
    .where(
      and(
        inArray(b.branchId, [...branchIds]),
        isNotNull(b.tableId),
        inArray(b.status, [...BLOCKING_STATUSES]),
        lt(b.startsAt, to),
        gt(b.blockedUntil, from),
      ),
    );
  return rows.flatMap((r) => (r.tableId ? [{ ...r, tableId: r.tableId }] : []));
}

export function settingsOf(branch: Pick<BranchForSlots, "bookingSettings">): BookingSettings {
  return resolveBookingSettings(branch.bookingSettings);
}

/** Free slots of one branch, given already loaded blocks (pure). */
export function branchSlots(
  branch: BranchForSlots,
  params: { date: string; party: number; now: Date; blocks: readonly Block[] },
): Slot[] {
  return getAvailableSlots({
    date: params.date,
    party: params.party,
    now: params.now,
    hours: branch.hours,
    settings: settingsOf(branch),
    tables: branch.tables,
    blocks: params.blocks,
  });
}

/** Free slots of one branch for a date and party, reading live blocks. */
export async function loadBranchSlots(
  db: Database,
  branch: BranchForSlots,
  params: { date: string; party: number; now: Date },
): Promise<Slot[]> {
  const blocks = await loadBlocks(db, [branch.id], params.date);
  return branchSlots(branch, { ...params, blocks });
}

/**
 * Up to `count` slot times, preferring those at or after `around` (HH:MM),
 * then the latest ones before it. Used for the chips on discovery cards.
 */
export function pickNearSlots(times: readonly string[], around: string | null, count = 3): string[] {
  if (!around) return times.slice(0, count);
  const after = times.filter((t) => t >= around);
  const before = times.filter((t) => t < around);
  const picked = new Set([...after.slice(0, count), ...before.slice(Math.max(0, before.length - Math.max(0, count - after.length)))]);
  return times.filter((t) => picked.has(t));
}
