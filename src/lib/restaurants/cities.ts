import { pickLocalized, type PublicLocale } from "./presentation";

const CITY_NAMES: Readonly<Record<string, { uz: string; ru: string; en: string }>> = {
  tashkent: { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" },
  samarkand: { uz: "Samarqand", ru: "Самарканд", en: "Samarkand" },
  bukhara: { uz: "Buxoro", ru: "Бухара", en: "Bukhara" },
  khiva: { uz: "Xiva", ru: "Хива", en: "Khiva" },
  fergana: { uz: "Farg'ona", ru: "Фергана", en: "Fergana" },
  andijan: { uz: "Andijon", ru: "Андижан", en: "Andijan" },
  namangan: { uz: "Namangan", ru: "Наманган", en: "Namangan" },
  nukus: { uz: "Nukus", ru: "Нукус", en: "Nukus" },
};

const CITY_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function isValidCitySlug(value: string): boolean {
  return CITY_SLUG.test(value);
}

/** Localized display name for a city slug, falling back to Title Case. */
export function cityDisplayName(slug: string, locale: PublicLocale): string {
  const key = slug.toLowerCase();
  const known = CITY_NAMES[key];
  if (known) return pickLocalized(known, locale);
  return key
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

/** Unique, sorted city slugs present among published branches. */
export function publishedCities(branches: readonly { city: string }[]): string[] {
  const set = new Set<string>();
  for (const b of branches) {
    const slug = b.city.trim().toLowerCase();
    if (isValidCitySlug(slug)) set.add(slug);
  }
  return [...set].toSorted();
}
