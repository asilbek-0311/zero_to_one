import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Discovery, DiscoverySkeleton } from "@/components/public/home/Discovery";
import { cityDisplayName, isValidCitySlug, publishedCities } from "@/lib/restaurants/cities";
import type { PublicLocale } from "@/lib/restaurants/presentation";
import { listPublishedBranches, showDemo } from "@/lib/restaurants/queries";
import { localizedPath, pageSeo } from "@/lib/restaurants/seo";

const HERO_GLOW =
  "radial-gradient(circle at 86% 8%, rgb(169 132 69 / 0.28) 0 120px, transparent 121px), radial-gradient(circle at 6% 120%, rgb(250 247 240 / 0.07) 0 260px, transparent 261px)";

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
    <main className="pb-8">
      <section aria-labelledby="city-title" className="bg-green-950 text-ivory" style={{ backgroundImage: HERO_GLOW }}>
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 pt-12 pb-24 md:px-8 md:pt-20 md:pb-28">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold-soft/90 uppercase">
            {t("eyebrow", { city: name })}
          </p>
          <h1
            id="city-title"
            className="max-w-3xl font-display text-[clamp(3rem,1.8rem+5.5vw,6.25rem)] leading-[0.92] font-semibold tracking-tight"
          >
            {t("headline", { city: name })}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-green-100/85 md:text-lg">
            {t("subline", { city: name })}
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <Suspense fallback={<DiscoverySkeleton label={th("loading")} />}>
          <Discovery locale={loc} city={slug} basePath={`/${slug}`} searchParams={searchParams} />
        </Suspense>

        <section aria-labelledby="city-seo-title" className="mt-20 grid gap-4 border-t border-hairline pt-10 md:grid-cols-[1fr_2fr]">
          <h2 id="city-seo-title" className="font-display text-3xl leading-tight font-semibold text-green-950">
            {t("seoTitle", { city: name })}
          </h2>
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted">{t("seoBody", { city: name })}</p>
        </section>
      </div>
    </main>
  );
}
