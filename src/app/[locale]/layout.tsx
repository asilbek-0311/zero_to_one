import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MobileTabBar } from "@/components/public/NavTabs";
import { SiteFooter } from "@/components/public/SiteFooter";
import { SiteHeader } from "@/components/public/SiteHeader";
import { VisitBeacon } from "@/components/public/VisitBeacon";
import { TelegramWebAppProvider } from "@/components/telegram/TelegramWebAppProvider";
import { routing } from "@/i18n/routing";
import { showDemo } from "@/lib/restaurants/visibility";
import { onest } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: t("title"),
    description: t("description"),
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Nav" });

  return (
    <html lang={locale} className={onest.variable}>
      <body className="min-h-dvh bg-canvas font-sans text-ink">
        <NextIntlClientProvider>
          <TelegramWebAppProvider locales={routing.locales}>
          <a
            href="#content"
            className="sr-only z-50 rounded-md bg-coal px-5 py-3 text-sm font-semibold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            {t("skipToContent")}
          </a>
          <SiteHeader />
          <div id="content" tabIndex={-1} className="outline-none">
            {children}
          </div>
          <SiteFooter showDemoNote={showDemo()} />
          <Suspense fallback={null}>
            <MobileTabBar />
            <VisitBeacon />
          </Suspense>
          </TelegramWebAppProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
