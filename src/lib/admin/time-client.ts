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
