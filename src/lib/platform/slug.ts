/**
 * URL slugs for restaurants and branches. Client-safe (no database access):
 * the create form previews the slug as the name is typed, and the Server
 * Actions validate it again with the same rules.
 *
 * Rules: lowercase ASCII letters, digits and single hyphens, no hyphen at
 * either end, 2–80 characters. Names in Uzbek Latin, Uzbek Cyrillic and
 * Russian are transliterated.
 */

export const SLUG_MIN = 2;
export const SLUG_MAX = 80;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CYRILLIC: Readonly<Record<string, string>> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
  ў: "o", қ: "q", ғ: "g", ҳ: "h",
};

/** Apostrophe-like marks used in Uzbek Latin (o', g', oʻ, gʻ) are dropped, not turned into hyphens. */
const APOSTROPHES = /['\u2018\u2019\u02bb\u02bc`´]/g;

export function slugify(input: string): string {
  const transliterated = [...input.toLowerCase()].map((ch) => CYRILLIC[ch] ?? ch).join("");
  return transliterated
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(APOSTROPHES, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX)
    .replace(/-+$/, "");
}

export function isValidSlug(value: string): boolean {
  return value.length >= SLUG_MIN && value.length <= SLUG_MAX && SLUG_PATTERN.test(value);
}
