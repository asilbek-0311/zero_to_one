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
      <div className="h-56 animate-pulse rounded-[28px] bg-cream motion-reduce:animate-none" />
    </div>
  );
}

export default function MePage({ params }: PageProps<"/[locale]/me">) {
  const { locale } = use(params);
  setRequestLocale(locale);
  const t = useTranslations("Me");

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-8 px-5 py-10 md:px-8 md:py-16">
      <h1 className="font-display text-[clamp(3rem,2rem+4vw,5rem)] leading-[0.92] font-semibold text-green-950">{t("title")}</h1>
      <Suspense fallback={<MyBookingsSkeleton />}>
        <MyBookings />
      </Suspense>
    </main>
  );
}
