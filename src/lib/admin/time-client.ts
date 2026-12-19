import { TZDate } from "@date-fns/tz";
import { ADMIN_TIMEZONE } from "./format";

/** Client-safe Tashkent date maths (no zod, no server imports). */

/** Epoch ms of local midnight for YYYY-MM-DD in Tashkent. */
export function localMidnightMs(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return new TZDate(y, m - 1, d, 0, 0, 0, ADMIN_TIMEZONE).getTime();
}

/** Epoch ms for a local date and "HH:MM". */
export function localTimeMs(date: string, time: string): number {
  const [h, min] = time.split(":").map(Number);
  return localMidnightMs(date) + (h * 60 + min) * 60_000;
}

/** "YYYY-MM-DD" in Tashkent time for an epoch instant. */
export function localDateOf(ms: number): string {
  const local = new TZDate(ms, ADMIN_TIMEZONE);
  const y = local.getFullYear();
  const m = String(local.getMonth() + 1).padStart(2, "0");
  const d = String(local.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
