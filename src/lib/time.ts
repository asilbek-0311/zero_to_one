import { TZDate } from "@date-fns/tz";
import { addMinutes, format } from "date-fns";
import { WEEKDAYS, type Weekday } from "./hours";

/** Every date and time shown to people is in this zone (SPEC 2). */
export const TIMEZONE = "Asia/Tashkent";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseDate(date: string): [number, number, number] {
  const match = ISO_DATE.exec(date);
  if (!match) throw new Error(`Invalid date "${date}", expected YYYY-MM-DD`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Instant for local midnight of a YYYY-MM-DD date in Tashkent. */
export function localMidnight(date: string): Date {
  const [y, m, d] = parseDate(date);
  return new Date(new TZDate(y, m - 1, d, 0, 0, 0, TIMEZONE).getTime());
}

/** Instant for a local date + "HH:MM" in Tashkent. */
export function localDateTime(date: string, time: string): Date {
  const [h, min] = time.split(":").map(Number);
  return addMinutes(localMidnight(date), h * 60 + min);
}

/** Weekday key of a local date. */
export function weekdayOf(date: string): Weekday {
  const [y, m, d] = parseDate(date);
  // getUTCDay on a UTC-noon date is timezone-proof. 0 = Sunday.
  const jsDay = new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
  return WEEKDAYS[(jsDay + 6) % 7];
}

/** Local YYYY-MM-DD for an instant. */
export function toLocalDate(instant: Date): string {
  return format(new TZDate(instant, TIMEZONE), "yyyy-MM-dd");
}

/** Local HH:MM for an instant. */
export function toLocalTime(instant: Date): string {
  return format(new TZDate(instant, TIMEZONE), "HH:mm");
}

/** Whole days between two local dates (b - a). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parseDate(a);
  const [by, bm, bd] = parseDate(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}
