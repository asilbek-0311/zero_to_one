import type { AdminLocale } from "./locales";
import { ADMIN_TIMEZONE } from "./format";

/**
 * Dates for the staff app in Uzbek and Russian.
 *
 * Browsers ship without Uzbek month names (Chrome prints "M12 19"), while Node
 * has them, so Intl gives broken text and a hydration mismatch. Uzbek is
 * therefore written out here; Russian goes through Intl.
 */
export type DateStyle =
  | "weekday" // shanba
  | "weekdayShort" // sha
  | "day" // 19
  | "dayMonth" // 19-dekabr
  | "dayMonthShort" // 19-dek
  | "full" // sha, 19-dekabr
  | "withYear"; // 19-dek, 2026

const UZ_WEEKDAYS = ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"];
const UZ_WEEKDAYS_SHORT = ["yak", "dush", "sesh", "chor", "pay", "jum", "shan"];
const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const UZ_MONTHS_SHORT = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];

const RU_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  weekday: { weekday: "long" },
  weekdayShort: { weekday: "short" },
  day: { day: "numeric" },
  dayMonth: { day: "numeric", month: "long" },
  dayMonthShort: { day: "numeric", month: "short" },
  full: { weekday: "short", day: "numeric", month: "long" },
  withYear: { day: "numeric", month: "short", year: "numeric" },
};

const parts = new Intl.DateTimeFormat("en-US", { timeZone: ADMIN_TIMEZONE, year: "numeric", month: "numeric", day: "numeric" });

function localParts(t: number) {
  const found = Object.fromEntries(parts.formatToParts(t).map((p) => [p.type, Number(p.value)]));
  const { year, month, day } = found as Record<"year" | "month" | "day", number>;
  return { year, month: month - 1, day, weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

export function formatDate(t: number | Date, style: DateStyle, locale: AdminLocale | string): string {
  const ms = typeof t === "number" ? t : t.getTime();
  if (locale !== "uz") return new Intl.DateTimeFormat("ru-RU", { ...RU_OPTIONS[style], timeZone: ADMIN_TIMEZONE }).format(ms);
  const { year, month, day, weekday } = localParts(ms);
  switch (style) {
    case "weekday":
      return UZ_WEEKDAYS[weekday];
    case "weekdayShort":
      return UZ_WEEKDAYS_SHORT[weekday];
    case "day":
      return String(day);
    case "dayMonth":
      return `${day}-${UZ_MONTHS[month]}`;
    case "dayMonthShort":
      return `${day}-${UZ_MONTHS_SHORT[month]}`;
    case "full":
      return `${UZ_WEEKDAYS_SHORT[weekday]}, ${day}-${UZ_MONTHS[month]}`;
    case "withYear":
      return `${day}-${UZ_MONTHS_SHORT[month]}, ${year}`;
  }
}
