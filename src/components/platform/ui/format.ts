import { formatDate } from "@/lib/admin/dates";
import { hhmm } from "@/lib/admin/format";
import type { AdminLocale } from "@/lib/admin/locales";

/** "19-dek, 2026" / "19 дек. 2026 г." in Tashkent. */
export function formatDay(ms: number, locale: AdminLocale): string {
  return formatDate(ms, "withYear", locale);
}

/** Day and time, for invite expiry. */
export function formatDateTime(ms: number, locale: AdminLocale): string {
  return `${formatDate(ms, "dayMonthShort", locale)}, ${hhmm(ms)}`;
}
