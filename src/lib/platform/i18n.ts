import { createTranslator } from "next-intl";
import adminRu from "../../../messages/admin/ru.json";
import adminUz from "../../../messages/admin/uz.json";
import ru from "../../../messages/platform/ru.json";
import uz from "../../../messages/platform/uz.json";
import publicRu from "../../../messages/ru.json";
import publicUz from "../../../messages/uz.json";
import type { AdminLocale } from "@/lib/admin/locales";

/**
 * Platform admin strings ("Platform" namespace). The client provider also
 * gets the "Admin" namespace (the shared Telegram sign-in screen uses it)
 * and the public "Taxonomy" labels (cuisines, features, occasions).
 */

export type PlatformMessages = typeof uz;

const MESSAGES: Record<AdminLocale, PlatformMessages> = { uz, ru };

export function platformClientMessages(locale: AdminLocale) {
  const admin = locale === "ru" ? adminRu : adminUz;
  const taxonomy = locale === "ru" ? publicRu.Taxonomy : publicUz.Taxonomy;
  return { ...admin, ...MESSAGES[locale], Taxonomy: taxonomy };
}

/** Server-side translator for the "Platform" namespace. */
export function platformTranslator(locale: AdminLocale) {
  return createTranslator({ locale, messages: MESSAGES[locale], namespace: "Platform" });
}

export type PlatformTranslator = ReturnType<typeof platformTranslator>;

/** Server-side translator for the public "Taxonomy" labels (cuisines, districts, features, occasions). */
export function platformTaxonomyTranslator(locale: AdminLocale) {
  const messages = { Taxonomy: locale === "ru" ? publicRu.Taxonomy : publicUz.Taxonomy };
  return createTranslator({ locale, messages, namespace: "Taxonomy" });
}
