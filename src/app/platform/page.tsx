import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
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
      <main className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-8 md:px-8 lg:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-5">
          <header className="flex flex-col gap-3">
            <p className="text-sm font-semibold tracking-wide text-gold-deep uppercase">{t("list.eyebrow")}</p>
            <h1 className="font-display text-4xl leading-none font-semibold">{t("list.title")}</h1>
            <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-1 text-sm">
              <div className="flex items-baseline gap-2">
                <dt className="text-muted">{t("list.total")}</dt>
                <dd className="text-xl font-bold tabular-nums">{total}</dd>
              </div>
              {RESTAURANT_STATUSES.map((s) => (
                <div key={s} className="flex items-baseline gap-2">
                  <dt className="text-muted">{t(`status.${s}`)}</dt>
                  <dd className="text-xl font-bold tabular-nums">{totals[s]}</dd>
                </div>
              ))}
            </dl>
          </header>
          <RestaurantFiltersBar filters={filters} t={t} />
          <RestaurantTable rows={rows} t={t} locale={locale} filtered={filtered} />
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <CreateRestaurantForm />
        </aside>
      </main>
    </>
  );
}
