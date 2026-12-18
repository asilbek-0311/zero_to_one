import { addDays } from "date-fns";
import { localMidnight, toLocalDate } from "@/lib/time";

/** Local YYYY-MM-DD dates from `today`, `count` days long. */
export function upcomingDates(today: string, count: number): string[] {
  const start = localMidnight(today);
  return Array.from({ length: Math.max(0, count) }, (_, i) => toLocalDate(addDays(start, i)));
}

/** Clamp a requested date into [today, today + maxDaysAhead]; otherwise today. */
export function clampDate(requested: string | null, today: string, maxDaysAhead: number): string {
  if (!requested) return today;
  return upcomingDates(today, maxDaysAhead + 1).includes(requested) ? requested : today;
}
