import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { publishedCities } from "@/lib/restaurants/cities";
import { listPublishedBranches, RESTAURANTS_TAG, showDemo } from "@/lib/restaurants/queries";
import { languageAlternates, localizedPath, SEO_LOCALES, siteUrl } from "@/lib/restaurants/seo";

/**
 * Home and every published branch in each published locale, with hreflang
 * alternates (SPEC 9, SPEC-MVP 5: English stays out until translated).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag(RESTAURANTS_TAG);

  const base = siteUrl();
  const absolute = (languages: Record<string, string>) =>
    Object.fromEntries(Object.entries(languages).map(([lang, path]) => [lang, `${base}${path}`]));

  const entry = (path: string, priority: number) =>
    SEO_LOCALES.map((locale) => ({
      url: `${base}${localizedPath(locale, path)}`,
      changeFrequency: "daily" as const,
      priority,
      alternates: { languages: absolute(languageAlternates(path)) },
    }));

  const branches = await listPublishedBranches(showDemo());
  const cities = publishedCities(branches);
  return [
    ...entry("", 1),
    ...cities.flatMap((city) => entry(`/${city}`, 0.9)),
    ...branches.flatMap((b) => entry(`/r/${b.slug}`, 0.8)),
  ];
}
