import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["uz", "ru", "en"],
  defaultLocale: "uz",
  localePrefix: "always",
});

export type Locale = (typeof routing.locales)[number];

/** Locales with finished copy: in the sitemap and hreflang (SPEC-MVP 5). */
export const PUBLISHED_LOCALES: readonly Locale[] = ["uz", "ru"];
