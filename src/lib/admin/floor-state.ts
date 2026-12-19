import { TABLE_BLOCKING_STATUSES, type FloorBooking, type FloorTable } from "./types";

/**
 * Pure floor logic (SPEC 6.3, 6.4, MVP fix F6). Runs on the server and in the
 * browser, so the host can scrub through the evening without a round trip.
 */

const MINUTE = 60_000;
/** A table turns "arriving" this long before its next booking. */
export const SOON_WINDOW_MINUTES = 45;
/** F6: late at starts_at + 1 min while not seated. */
export const LATE_AFTER_MINUTES = 1;
/** F6: suggest (never auto-mark) a no-show after this. */
export const NO_SHOW_SUGGEST_MINUTES = 15;
/** SPEC 6.4: a seated party past ends_at + 15 min is overdue. */
export const OVERDUE_AFTER_MINUTES = 15;
/** Times further than this from "now" are a preview, not the live floor. */
const LIVE_TOLERANCE_MS = MINUTE;

export type TableState = "free" | "soon" | "booked" | "seated" | "clearing" | "late";

export type TableStateBooking = Pick<FloorBooking, "tableId" | "status" | "startsAt" | "endsAt" | "blockedUntil">;

export interface TableStatus<T extends TableStateBooking = FloorBooking> {
  state: TableState;
  /** The booking that gives the table its state (current, late or next). */
  booking: T | null;
  /** Next upcoming booking after `at`, if any. */
  next: T | null;
  /** Whole minutes late (state "late"). */
  lateMinutes: number;
  suggestNoShow: boolean;
  /** Seated past ends_at + 15 min (live only). */
  overdue: boolean;
}

export function isBlocking(booking: Pick<FloorBooking, "status">): boolean {
  return (TABLE_BLOCKING_STATUSES as readonly string[]).includes(booking.status);
}

export function isWaitingForGuest(booking: Pick<FloorBooking, "status">): boolean {
  return booking.status === "requested" || booking.status === "confirmed" || booking.status === "pending";
}

/** Whole minutes past the start; 0 until LATE_AFTER_MINUTES has passed or once seated. */
export function lateMinutes(booking: Pick<FloorBooking, "status" | "startsAt">, now: number): number {
  if (!isWaitingForGuest(booking)) return 0;
  const minutes = Math.floor((now - booking.startsAt) / MINUTE);
  return minutes >= LATE_AFTER_MINUTES ? minutes : 0;
}

/** No-show is only a suggestion and only valid from `confirmed` (state machine). */
export function suggestsNoShow(booking: Pick<FloorBooking, "status" | "startsAt">, now: number): boolean {
  return booking.status === "confirmed" && lateMinutes(booking, now) >= NO_SHOW_SUGGEST_MINUTES;
}

export function isOverdue(booking: Pick<FloorBooking, "status" | "endsAt">, now: number): boolean {
  return booking.status === "seated" && now > booking.endsAt + OVERDUE_AFTER_MINUTES * MINUTE;
}

function emptyStatus<T extends TableStateBooking>(state: TableState, booking: T | null, next: T | null): TableStatus<T> {
  return { state, booking, next, lateMinutes: 0, suggestNoShow: false, overdue: false };
}

/**
 * State of one table at instant `at`. When `at` is "now" the floor is live:
 * seated and clearing parties count whatever the clock says, and waiting
 * guests past their start are late. Any other `at` is a preview of the plan.
 */
export function deriveTableStatus<T extends TableStateBooking>(
  tableId: string,
  bookings: readonly T[],
  at: number,
  now: number,
): TableStatus<T> {
  const mine = bookings.filter((b) => b.tableId === tableId && isBlocking(b));
  const live = Math.abs(at - now) <= LIVE_TOLERANCE_MS;
  const next =
    mine
      .filter((b) => isWaitingForGuest(b) && b.startsAt > at)
      .toSorted((a, b) => a.startsAt - b.startsAt)[0] ?? null;

  if (live) {
    const seated = mine.find((b) => b.status === "seated");
    if (seated) return { ...emptyStatus("seated", seated, next), overdue: isOverdue(seated, now) };
    const clearing = mine.find((b) => b.status === "clearing");
    if (clearing) return emptyStatus("clearing", clearing, next);
    const waiting = mine
      .filter((b) => isWaitingForGuest(b) && b.startsAt <= now && now < b.blockedUntil)
      .toSorted((a, b) => a.startsAt - b.startsAt)[0];
    if (waiting) {
      const late = lateMinutes(waiting, now);
      if (late > 0) {
        return { ...emptyStatus("late", waiting, next), lateMinutes: late, suggestNoShow: suggestsNoShow(waiting, now) };
      }
      return emptyStatus("soon", waiting, next);
    }
  } else {
    const covering = mine.find((b) => b.startsAt <= at && at < b.blockedUntil);
    if (covering) {
      const state: TableState =
        covering.status === "seated" ? "seated" : covering.status === "clearing" ? "clearing" : "booked";
      return emptyStatus(state, covering, next);
    }
  }

  if (next && next.startsAt - at <= SOON_WINDOW_MINUTES * MINUTE) return emptyStatus("soon", next, next);
  return emptyStatus("free", null, next);
}

/** Waiting guests for the left column, earliest first. */
export function comingIn(bookings: readonly FloorBooking[]): FloorBooking[] {
  return bookings
    .filter((b) => b.status === "confirmed" || b.status === "requested")
    .toSorted((a, b) => a.startsAt - b.startsAt);
}

/** Seated and clearing parties, soonest to leave first. */
export function goingOut(bookings: readonly FloorBooking[]): FloorBooking[] {
  return bookings
    .filter((b) => b.status === "seated" || b.status === "clearing")
    .toSorted((a, b) => a.endsAt - b.endsAt);
}

export function newRequests(bookings: readonly FloorBooking[]): FloorBooking[] {
  return bookings.filter((b) => b.status === "requested").toSorted((a, b) => a.startsAt - b.startsAt);
}

export interface TableCandidate {
  table: FloorTable;
  /** Seat limits allow the party. */
  fits: boolean;
}

/**
 * Tables that are free over [start, blockedUntil), ignoring `excludeBookingId`
 * (the booking being moved). Fitting tables first, smallest first.
 */
export function freeTablesFor(params: {
  tables: readonly FloorTable[];
  bookings: readonly FloorBooking[];
  party: number;
  start: number;
  blockedUntil: number;
  excludeBookingId?: string;
  excludeTableId?: string | null;
}): TableCandidate[] {
  const { tables, bookings, party, start, blockedUntil, excludeBookingId, excludeTableId } = params;
  const busy = new Set(
    bookings
      .filter(
        (b) =>
          b.id !== excludeBookingId &&
          b.tableId !== null &&
          isBlocking(b) &&
          b.startsAt < blockedUntil &&
          start < b.blockedUntil,
      )
      .map((b) => b.tableId as string),
  );
  return tables
    .filter((t) => t.isActive && t.id !== excludeTableId && !busy.has(t.id))
    .map((table) => ({ table, fits: table.seatsMin <= party && party <= table.seatsMax }))
    .toSorted(
      (a, b) =>
        Number(b.fits) - Number(a.fits) ||
        a.table.seatsMax - b.table.seatsMax ||
        a.table.label.localeCompare(b.table.label, undefined, { numeric: true }),
    );
}

/** Start of the next blocking booking on a table after `from`, if any. */
export function nextStartOnTable(tableId: string, bookings: readonly FloorBooking[], from: number): number | null {
  const starts = bookings
    .filter((b) => b.tableId === tableId && isBlocking(b) && b.startsAt > from)
    .map((b) => b.startsAt);
  return starts.length ? Math.min(...starts) : null;
}
