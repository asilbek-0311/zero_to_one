import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { ActiveBookingBanner } from "@/components/public/home/ActiveBookingBanner";
import { Discovery, DiscoverySkeleton } from "@/components/public/home/Discovery";
import { Hero } from "@/components/public/home/Hero";
import { HowItWorks } from "@/components/public/home/HowItWorks";
import type { PublicLocale } from "@/lib/restaurants/presentation";
import { pageSeo } from "@/lib/restaurants/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    title: { absolute: t("homeTitle") },
    description: t("homeDescription"),
    ...pageSeo(locale, ""),
    openGraph: { title: t("homeTitle"), description: t("homeDescription"), type: "website", locale },
  };
}

export default function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Home");

  return (
    <main>
      <Suspense fallback={null}>
        <ActiveBookingBanner />
      </Suspense>
      <Hero eyebrow={t("eyebrow")} title={t("headline")} subline={t("subline")} />

      <div className="mx-auto max-w-[1240px] px-5 md:px-8">
        <Suspense fallback={<DiscoverySkeleton label={t("loading")} />}>
          <Discovery locale={locale as PublicLocale} searchParams={searchParams} />
        </Suspense>

        <HowItWorks />

        <section aria-labelledby="seo-title" className="mt-20 grid gap-4 md:mt-28 md:grid-cols-[1fr_1.6fr] md:gap-10">
          <h2 id="seo-title" className="type-h2">
            {t("seoTitle")}
          </h2>
          <p className="max-w-2xl text-base leading-relaxed text-muted">{t("seoBody")}</p>
        </section>
      </div>
    </main>
  );
}
