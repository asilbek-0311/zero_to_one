import { ADMIN_BOOKING_STATUSES, type AdminBookingStatus } from "./types";

/** Search-param parsing for admin pages. Untrusted input: validate, never throw. */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDateParam(value: string | string[] | undefined): string | null {
  if (typeof value !== "string") return null;
  const m = ISO_DATE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  const valid = probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
  return valid && y >= 2020 && y <= 2100 ? value : null;
}

export function parseStatusParam(value: string | string[] | undefined): AdminBookingStatus | "all" {
  return typeof value === "string" && (ADMIN_BOOKING_STATUSES as readonly string[]).includes(value)
    ? (value as AdminBookingStatus)
    : "all";
}

export function parseQueryParam(value: string | string[] | undefined, max = 80): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** YYYY-MM-DD plus `days` (calendar arithmetic, timezone-free). */
export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + days));
  return shifted.toISOString().slice(0, 10);
}
