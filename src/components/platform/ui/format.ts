import type { AdminLocale } from "@/lib/admin/locales";

const INTL_LOCALE: Record<AdminLocale, string> = { uz: "uz-Latn-UZ", ru: "ru-RU" };

/** "19 dek 2026" style day, in the given time zone. */
export function formatDay(ms: number, locale: AdminLocale, timeZone: string): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: "numeric", month: "short", year: "numeric", timeZone }).format(
    new Date(ms),
  );
}

/** Day and time, for invite expiry. */
export function formatDateTime(ms: number, locale: AdminLocale, timeZone: string): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone,
  }).format(new Date(ms));
}
