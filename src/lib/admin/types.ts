/**
 * Plain, serialisable shapes the admin server components hand to client
 * components. Instants are epoch milliseconds so they survive the RSC
 * boundary unchanged and are cheap to compare.
 *
 * No imports from the database layer here: this file is bundled for the
 * browser.
 */

export const ADMIN_BOOKING_STATUSES = [
  "pending",
  "requested",
  "confirmed",
  "declined",
  "seated",
  "clearing",
  "completed",
  "cancelled",
  "no_show",
  "expired",
] as const;
export type AdminBookingStatus = (typeof ADMIN_BOOKING_STATUSES)[number];

/** Must match BLOCKING_STATUSES in src/db/schema/enums.ts (a unit test checks). */
export const TABLE_BLOCKING_STATUSES = ["pending", "requested", "confirmed", "seated", "clearing"] as const;

export type AdminBookingSource = "web" | "telegram" | "phone" | "walk_in" | "instagram";
export type AdminRole = "owner" | "manager" | "host";

export interface FloorZone {
  id: string;
  name: string;
  sort: number;
}

export interface FloorTable {
  id: string;
  label: string;
  zoneId: string | null;
  seatsMin: number;
  seatsMax: number;
  shape: "round" | "rect";
  x: number;
  y: number;
  w: number;
  h: number;
  isActive: boolean;
}

export interface FloorBooking {
  id: string;
  tableId: string | null;
  partySize: number;
  startsAt: number;
  endsAt: number;
  blockedUntil: number;
  status: AdminBookingStatus;
  source: AdminBookingSource;
  guestId: string | null;
  /** Name on the booking, else the CRM name. */
  name: string | null;
  phone: string | null;
  tags: string[];
  guestNotes: string | null;
  allergies: string | null;
  visits: number;
  /** Null when the viewer may not see spend. */
  spendUzs: number | null;
  occasion: string | null;
  note: string | null;
  guestConfirmed: boolean;
  /** True when the guest has a linked Telegram chat (can receive reminders). */
  hasTelegram: boolean;
  seatedAt: number | null;
  clearedAt: number | null;
}

/** Booking rules the floor needs on the client (walk-in length, move checks). */
export interface FloorRules {
  bufferMinutes: number;
  walkInMinMinutes: number;
  clearingMinutes: number;
  durationByParty: Record<string, number>;
}

export interface BranchSummary {
  id: string;
  slug: string;
  name: string;
  restaurantName: string;
  district: string | null;
  /** For the dish on its card in the branch picker. */
  cuisines: string[];
}

export type ActionErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid"
  | "invalid_transition"
  | "table_taken"
  | "table_does_not_fit"
  | "no_table"
  | "invalid_phone"
  | "no_telegram"
  | "reminder_recently_sent"
  | "booking_in_past"
  | "table_has_bookings"
  | "unknown";

export type ActionResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: ActionErrorCode };
