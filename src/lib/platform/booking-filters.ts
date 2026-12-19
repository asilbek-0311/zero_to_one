import type { BookingStatus } from "@/db/schema/enums";

export type PlatformBookingFilterStatus = "requested" | "confirmed" | "all";

export type BookingHandledVia =
  | "telegram_group"
  | "telegram_ops"
  | "platform"
  | "admin"
  | "guest"
  | "auto"
  | null;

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
  staffChatTitle: string | null;
  handledVia: BookingHandledVia;
  restaurantId: string;
  restaurantName: string;
  createdAt: string;
}

/** Derive where the latest confirm/decline/cancel decision came from. */
/** The team may say who came from half an hour before the booked time, not earlier. */
const ARRIVAL_EARLY_MS = 30 * 60_000;

export function canMarkArrival(booking: { status: BookingStatus; startsAt: string | Date }, now: number): boolean {
  return booking.status === "confirmed" && new Date(booking.startsAt).getTime() - ARRIVAL_EARLY_MS <= now;
}

export function classifyHandledVia(
  event: { type: string; toStatus: string | null; meta: Record<string, unknown> | null } | null | undefined,
): BookingHandledVia {
  if (!event) return null;
  if (event.type === "finalized" && event.toStatus === "confirmed") return "auto";
  if (event.type !== "status_changed") return null;
  const meta = event.meta ?? {};
  const reason = typeof meta.reason === "string" ? meta.reason : "";
  const actor = typeof meta.actor === "string" ? meta.actor : "";

  if (reason === "telegram_backup_chat") return "telegram_ops";
  if (reason === "telegram_staff_chat" || reason === "telegram_membership") return "telegram_group";
  if (reason === "platform_admin") return "platform";
  if (actor === "guest" || reason === "guest_cancelled_in_telegram") return "guest";
  if (actor === "staff") return "admin";
  return null;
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
