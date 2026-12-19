/** Client-safe locale constants for the staff app (no message files here). */

export const ADMIN_LOCALES = ["uz", "ru"] as const;
export type AdminLocale = (typeof ADMIN_LOCALES)[number];
export const DEFAULT_ADMIN_LOCALE: AdminLocale = "uz";
export const ADMIN_TIME_ZONE = "Asia/Tashkent";
/** Language choice on the sign-in screen, before there is a user. */
export const ADMIN_LOCALE_COOKIE = "jb_admin_locale";

/** English users get Russian until English copy ships (SPEC-MVP 5). */
export function resolveAdminLocale(value: string | null | undefined): AdminLocale {
  if (value === "ru" || value === "en") return "ru";
  return DEFAULT_ADMIN_LOCALE;
}

export function isAdminLocale(value: unknown): value is AdminLocale {
  return typeof value === "string" && (ADMIN_LOCALES as readonly string[]).includes(value);
}
