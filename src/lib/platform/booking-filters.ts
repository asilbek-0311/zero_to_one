import type { BookingStatus } from "@/db/schema/enums";

export type PlatformBookingFilterStatus = "requested" | "confirmed" | "all";

export interface PlatformBookingFilters {
  status: PlatformBookingFilterStatus;
  branchId?: string;
  q?: string;
}

export interface PlatformBookingRow {
  id: string;
  status: BookingStatus;
  startsAt: string;
  partySize: number;
  guestName: string | null;
  guestPhone: string | null;
  occasion: string | null;
  note: string | null;
  tableLabel: string | null;
  branchId: string;
  branchSlug: string;
  branchName: string;
  branchPhone: string | null;
  bookingVia: "restaurant" | "joyband";
  hasStaffChat: boolean;
  restaurantId: string;
  restaurantName: string;
  createdAt: string;
}

export interface PlatformBookingStats {
  pending: number;
  confirmedToday: number;
  upcomingTotal: number;
}

export interface PlatformBranchOption {
  id: string;
  name: string;
  restaurantName: string;
  slug: string;
  hasStaffChat: boolean;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePlatformBookingFilters(
  params: Record<string, string | string[] | undefined>,
): PlatformBookingFilters {
  const rawStatus = first(params.status);
  const status: PlatformBookingFilterStatus =
    rawStatus === "requested" || rawStatus === "confirmed" || rawStatus === "all" ? rawStatus : "all";
  const rawBranch = first(params.branch)?.trim();
  const branchId = rawBranch && UUID_RE.test(rawBranch) ? rawBranch : undefined;
  const q = first(params.q)?.trim() || undefined;
  return { status, branchId, q };
}

/**
 * Sort operator queue: pending `requested` bookings always come first (soonest
 * visit first), then upcoming active bookings soonest first, then past/closed
 * bookings newest first.
 */
export function sortPlatformBookings(rows: readonly PlatformBookingRow[], nowMs: number): PlatformBookingRow[] {
  const bucket = (row: PlatformBookingRow): number => {
    if (row.status === "requested") return 0;
    const startMs = new Date(row.startsAt).getTime();
    if ((row.status === "confirmed" || row.status === "seated" || row.status === "clearing") && startMs >= nowMs - 3_600_000) {
      return 1;
    }
    return 2;
  };
  return rows.toSorted((a, b) => {
    const ba = bucket(a);
    const bb = bucket(b);
    if (ba !== bb) return ba - bb;
    const sa = new Date(a.startsAt).getTime();
    const sb = new Date(b.startsAt).getTime();
    return ba < 2 ? sa - sb : sb - sa;
  });
}
