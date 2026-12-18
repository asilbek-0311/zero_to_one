import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { Discovery, DiscoverySkeleton } from "@/components/public/home/Discovery";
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

const HERO_GLOW =
  "radial-gradient(circle at 86% 8%, rgb(169 132 69 / 0.28) 0 120px, transparent 121px), radial-gradient(circle at 6% 120%, rgb(250 247 240 / 0.07) 0 260px, transparent 261px)";

export default function HomePage({ params, searchParams }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Home");

  return (
    <main className="pb-8">
      <section aria-labelledby="home-title" className="bg-green-950 text-ivory" style={{ backgroundImage: HERO_GLOW }}>
        <div className="mx-auto flex max-w-[1200px] flex-col gap-4 px-5 pt-12 pb-24 md:px-8 md:pt-20 md:pb-28">
          <p className="text-xs font-semibold tracking-[0.18em] text-gold-soft/90 uppercase">{t("eyebrow")}</p>
          <h1
            id="home-title"
            className="max-w-3xl font-display text-[clamp(3.25rem,2rem+6vw,7rem)] leading-[0.9] font-semibold tracking-tight"
          >
            {t("headline")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-green-100/85 md:text-lg">{t("subline")}</p>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] px-5 md:px-8">
        <Suspense fallback={<DiscoverySkeleton label={t("loading")} />}>
          <Discovery locale={locale as PublicLocale} searchParams={searchParams} />
        </Suspense>

        <section aria-labelledby="seo-title" className="mt-20 grid gap-4 border-t border-hairline pt-10 md:grid-cols-[1fr_2fr]">
          <h2 id="seo-title" className="font-display text-3xl leading-tight font-semibold text-green-950">
            {t("seoTitle")}
          </h2>
          <p className="max-w-2xl text-[15px] leading-relaxed text-muted">{t("seoBody")}</p>
        </section>
      </div>
    </main>
  );
}
