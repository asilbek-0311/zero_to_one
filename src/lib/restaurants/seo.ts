import type { Metadata } from "next";

/**
 * Canonical and hreflang links. Only Uzbek and Russian are published; English
 * pages exist (falling back to Russian) but stay out of hreflang and the
 * sitemap and are marked noindex until translated (SPEC-MVP 5).
 */

export const SEO_LOCALES = ["uz", "ru"] as const;

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

/** `path` is the locale-less path, e.g. "" or "/r/some-slug". */
export function localizedPath(locale: string, path: string): string {
  return `/${locale}${path}`;
}

export function languageAlternates(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(SEO_LOCALES.map((l) => [l, localizedPath(l, path)])),
    "x-default": localizedPath("uz", path),
  };
}

export function pageSeo(locale: string, path: string): Pick<Metadata, "alternates" | "robots"> {
  const published = (SEO_LOCALES as readonly string[]).includes(locale);
  return {
    alternates: {
      canonical: localizedPath(published ? locale : "ru", path),
      languages: languageAlternates(path),
    },
    ...(published ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Serialize JSON-LD for a <script> tag without allowing `</script>` breakouts. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}
