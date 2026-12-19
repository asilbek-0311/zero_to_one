import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, use } from "react";
import { MyBookings } from "@/components/public/me/MyBookings";

export async function generateMetadata({ params }: PageProps<"/[locale]/me">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Me" });
  // Private page: never indexed.
  return { title: { absolute: t("metaTitle") }, robots: { index: false, follow: false } };
}

function MyBookingsSkeleton() {
  const t = useTranslations("Common");
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p role="status" className="sr-only">
        {t("loading")}
      </p>
      <div className="h-80 animate-pulse rounded-xl bg-tile-strong" />
    </div>
  );
}

export default function MePage({ params }: PageProps<"/[locale]/me">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Me");

  return (
    <main className="mx-auto flex max-w-[1240px] flex-col gap-7 px-5 pt-4 md:gap-9 md:px-8 md:pt-8">
      <h1 className="type-h1">{t("title")}</h1>
      <Suspense fallback={<MyBookingsSkeleton />}>
        <MyBookings />
      </Suspense>
    </main>
  );
}
