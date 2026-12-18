import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/restaurants/seo";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Private, operational and English (untranslated) pages stay out of search.
        disallow: ["/api/", "/admin", "/platform", "/tg", "/uz/me", "/ru/me", "/en/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
