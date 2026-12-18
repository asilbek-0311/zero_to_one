import type { OpeningHours, OpeningInterval } from "@/lib/hours";
import { WEEKDAYS } from "@/lib/hours";

/** Same intervals every day of the week. */
export function everyDay(...intervals: OpeningInterval[]): OpeningHours {
  return Object.fromEntries(WEEKDAYS.map((day) => [day, intervals.map((i) => ({ ...i }))]));
}

/** Weekday intervals Mon-Thu, other intervals Fri-Sun. */
export function weekdaysAndWeekend(weekdays: OpeningInterval[], weekend: OpeningInterval[]): OpeningHours {
  return Object.fromEntries(
    WEEKDAYS.map((day, index) => [day, (index < 4 ? weekdays : weekend).map((i) => ({ ...i }))]),
  );
}
