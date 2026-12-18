import type { BookingStatus } from "@/db/schema/enums";

/**
 * Allowed booking status changes (SPEC 6.4 plus MVP `pending`/`expired`).
 *
 *   pending -> requested | confirmed | expired | cancelled
 *   requested -> confirmed | declined | cancelled | seated (guest arrives first)
 *   confirmed -> seated | cancelled | no_show
 *   seated -> clearing | completed
 *   clearing -> completed
 *
 * Walk-ins are created directly as `seated`.
 */
const TRANSITIONS: Readonly<Record<BookingStatus, readonly BookingStatus[]>> = {
  pending: ["requested", "confirmed", "expired", "cancelled"],
  requested: ["confirmed", "declined", "cancelled", "seated"],
  confirmed: ["seated", "cancelled", "no_show"],
  seated: ["clearing", "completed"],
  clearing: ["completed"],
  declined: [],
  completed: [],
  cancelled: [],
  no_show: [],
  expired: [],
};

export function nextStatusesFrom(status: BookingStatus): readonly BookingStatus[] {
  return TRANSITIONS[status];
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isTerminal(status: BookingStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: BookingStatus,
    readonly to: BookingStatus,
  ) {
    super(`Cannot move booking from ${from} to ${to}`);
    this.name = "InvalidTransitionError";
  }
}

export function assertTransition(from: BookingStatus, to: BookingStatus): void {
  if (!canTransition(from, to)) throw new InvalidTransitionError(from, to);
}
