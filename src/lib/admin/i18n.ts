import { createTranslator } from "next-intl";
import ru from "../../../messages/admin/ru.json";
import uz from "../../../messages/admin/uz.json";
import type { AdminLocale } from "./locales";

/**
 * Staff app strings. The admin has its own root layout outside the public
 * `[locale]` tree, so it does not go through src/i18n/request.ts: the
 * locale comes from the signed-in user (`users.locale`), default Uzbek.
 * Client components import constants from ./locales instead of this file.
 */

export * from "./locales";

export type AdminMessages = typeof uz;

const MESSAGES: Record<AdminLocale, AdminMessages> = { uz, ru };

export function adminMessages(locale: AdminLocale): AdminMessages {
  return MESSAGES[locale];
}

/** Server-side translator for the "Admin" namespace. */
export function adminTranslator(locale: AdminLocale) {
  return createTranslator({ locale, messages: MESSAGES[locale], namespace: "Admin" });
}

export type AdminTranslator = ReturnType<typeof adminTranslator>;
