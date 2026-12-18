import { z } from "zod";

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:MM");

export const openingIntervalSchema = z.object({ open: hhmm, close: hhmm });
export type OpeningInterval = z.infer<typeof openingIntervalSchema>;

/**
 * Opening hours per weekday, local time (Asia/Tashkent).
 * `close` <= `open` means the interval ends after midnight (e.g. 18:00–02:00).
 * A missing or empty day means closed.
 */
export const openingHoursSchema = z.partialRecord(
  z.enum(WEEKDAYS),
  z.array(openingIntervalSchema),
);
export type OpeningHours = z.infer<typeof openingHoursSchema>;

/** "HH:MM" -> minutes since midnight. */
export function toMinutes(value: string): number {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

/** Minutes since midnight -> "HH:MM" (wraps past 24h). */
export function fromMinutes(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
