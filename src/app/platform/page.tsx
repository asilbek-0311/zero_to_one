import { ChartColumn, Phone, Sparkles } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { BUTTON } from "@/components/admin/ui/styles";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { CreateRestaurantForm } from "@/components/platform/restaurants/CreateRestaurantForm";
import { RestaurantFiltersBar } from "@/components/platform/restaurants/RestaurantFiltersBar";
import { RestaurantTable } from "@/components/platform/restaurants/RestaurantTable";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTranslator } from "@/lib/platform/i18n";
import { listRestaurants, restaurantTotals } from "@/lib/platform/queries";
import { parseRestaurantFilters } from "@/lib/platform/schemas";
import { RESTAURANT_STATUSES } from "@/lib/platform/types";

export const instant = false;

/** `/platform`: every restaurant on the platform, with filters, search and "create". */
export default function PlatformIndexPage(props: PageProps<"/platform">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RestaurantsIndex {...props} />
    </Suspense>
  );
}

async function RestaurantsIndex({ searchParams }: PageProps<"/platform">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null; // the root layout shows sign-in or 403
  const filters = parseRestaurantFilters(await searchParams);
  const [locale, rows, totals] = await Promise.all([getPlatformLocale(), listRestaurants(filters), restaurantTotals()]);
  const t = platformTranslator(locale);
  const total = RESTAURANT_STATUSES.reduce((sum, s) => sum + totals[s], 0);
  const filtered = Boolean(filters.status || filters.demo || filters.q);

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 md:px-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <header className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="type-h1">{t("list.title")}</h1>
              <div className="flex flex-wrap gap-2">
                <Link href="/platform/moods" className={BUTTON.white}>
                  <Sparkles aria-hidden size={17} strokeWidth={2.2} />
                  {t("moods.link")}
                </Link>
                <Link href="/platform/interest" className={BUTTON.white}>
                  <Phone aria-hidden size={17} strokeWidth={2.2} />
                  {t("interest.link")}
                </Link>
                <Link href="/platform/stats" className={BUTTON.accent}>
                  <ChartColumn aria-hidden size={17} strokeWidth={2.2} />
                  {t("stats.link")}
                </Link>
              </div>
            </div>
            <dl className="flex flex-wrap gap-x-7 gap-y-2 text-[15px]">
              <div className="flex items-baseline gap-2">
                <dt className="text-muted">{t("list.total")}</dt>
                <dd className="order-first text-2xl font-extrabold tracking-[-0.03em] tabular-nums">{total}</dd>
              </div>
              {RESTAURANT_STATUSES.map((s) => (
                <div key={s} className="flex items-baseline gap-2">
                  <dt className="text-muted">{t(`status.${s}`)}</dt>
                  <dd className="order-first text-2xl font-extrabold tracking-[-0.03em] tabular-nums">{totals[s]}</dd>
                </div>
              ))}
            </dl>
          </header>
          <RestaurantFiltersBar filters={filters} t={t} />
          <RestaurantTable rows={rows} t={t} locale={locale} filtered={filtered} />
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <CreateRestaurantForm />
        </aside>
      </main>
    </>
  );
}
