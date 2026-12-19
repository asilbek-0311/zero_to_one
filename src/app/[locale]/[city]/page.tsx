import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Discovery, DiscoverySkeleton } from "@/components/public/home/Discovery";
import { Hero } from "@/components/public/home/Hero";
import { cityDisplayName, isValidCitySlug, publishedCities } from "@/lib/restaurants/cities";
import type { PublicLocale } from "@/lib/restaurants/presentation";
import { listPublishedBranches, showDemo } from "@/lib/restaurants/queries";
import { localizedPath, pageSeo } from "@/lib/restaurants/seo";

export async function generateStaticParams(): Promise<{ city: string }[]> {
  const branches = await listPublishedBranches(showDemo());
  return publishedCities(branches).map((city) => ({ city }));
}

export async function generateMetadata({ params }: PageProps<"/[locale]/[city]">): Promise<Metadata> {
  const { locale, city } = await params;
  const slug = city.toLowerCase();
  const branches = await listPublishedBranches(showDemo());
  const t = await getTranslations({ locale, namespace: "City" });
  if (!isValidCitySlug(slug) || !publishedCities(branches).includes(slug)) {
    return { title: t("notFound"), robots: { index: false } };
  }

  const name = cityDisplayName(slug, locale as PublicLocale);
  const title = t("metaTitle", { city: name });
  const description = t("metaDescription", { city: name });
  return {
    title: { absolute: title },
    description,
    ...pageSeo(locale, `/${slug}`),
    openGraph: {
      title,
      description,
      type: "website",
      locale,
      url: localizedPath(locale, `/${slug}`),
    },
  };
}

/** City discovery page (`/[locale]/[city]`, SPEC-MVP §1). */
export default async function CityPage({ params, searchParams }: PageProps<"/[locale]/[city]">) {
  const { locale, city } = await params;
  setRequestLocale(locale);
  const slug = city.toLowerCase();
  const branches = await listPublishedBranches(showDemo());
  if (!isValidCitySlug(slug) || !publishedCities(branches).includes(slug)) {
    notFound();
  }

  const loc = locale as PublicLocale;
  const name = cityDisplayName(slug, loc);
  const [t, th] = await Promise.all([getTranslations("City"), getTranslations("Home")]);

  return (
    <main>
      <Hero eyebrow={t("eyebrow", { city: name })} title={t("headline", { city: name })} subline={t("subline", { city: name })} />

      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <Suspense fallback={<DiscoverySkeleton label={th("loading")} />}>
          <Discovery locale={loc} city={slug} basePath={`/${slug}`} searchParams={searchParams} />
        </Suspense>

        <section aria-labelledby="city-seo-title" className="mt-20 grid gap-4 md:mt-28 md:grid-cols-[1fr_1.6fr] md:gap-10">
          <h2 id="city-seo-title" className="type-h2">
            {t("seoTitle", { city: name })}
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-muted">{t("seoBody", { city: name })}</p>
        </section>
      </div>
    </main>
  );
}
