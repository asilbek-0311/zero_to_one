import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { clampDate, upcomingDates } from "@/lib/restaurants/dates";
import { parseDiscoveryParams, type DiscoveryFilters } from "@/lib/restaurants/params";
import {
  CUISINES,
  FEATURES,
  isKnown,
  matchesQuery,
  type PublicLocale,
} from "@/lib/restaurants/presentation";
import { listPublishedBranches, listTablesForBranches, showDemo, type BranchCard } from "@/lib/restaurants/queries";
import { branchSlots, loadBlocks, pickNearSlots } from "@/lib/restaurants/slots-loader";
import { localMidnight, TIMEZONE, toLocalDate } from "@/lib/time";
import { FilterChips } from "./FilterChips";
import { RestaurantRow } from "./RestaurantRow";
import { SearchForm, type DateOption } from "./SearchForm";

/** Days offered in the home date picker. */
const DISCOVERY_DAYS = 14;

type Translate = (key: string) => string;

function applyFilters(cards: readonly BranchCard[], filters: DiscoveryFilters, tx: Translate): BranchCard[] {
  return cards.filter((card) => {
    if (filters.cuisine && !card.cuisines.includes(filters.cuisine)) return false;
    if (filters.price && (card.priceLevel ?? 0) > filters.price) return false;
    const labels = [
      ...card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`)),
      ...card.features.filter((f) => isKnown(FEATURES, f)).map((f) => tx(`feature.${f}`)),
    ];
    return matchesQuery([card.name, card.restaurantName, card.district, card.city, ...card.cuisines, ...labels], filters.q);
  });
}

interface DiscoveryProps {
  locale: PublicLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  /** Optional city slug filter (for `/[locale]/[city]` pages). */
  city?: string;
  basePath?: string;
}

/**
 * Search form, filters and the restaurant list with live free times.
 * Reads the URL and live availability, so it renders per request inside
 * <Suspense>; the branch list itself comes from the cache.
 */
export async function Discovery({ locale, searchParams, city, basePath = "/" }: DiscoveryProps) {
  const filters = parseDiscoveryParams(await searchParams);
  await connection();
  const now = new Date();
  const today = toLocalDate(now);
  const date = clampDate(filters.date, today, DISCOVERY_DAYS - 1);

  const [t, tx, tb, format, published] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Taxonomy"),
    getTranslations("Booking"),
    getFormatter(),
    listPublishedBranches(showDemo()),
  ]);
  const all = city ? published.filter((card) => card.city.toLowerCase() === city.toLowerCase()) : published;

  const dayLabel = (value: string, index: number) =>
    index === 0
      ? tb("today")
      : index === 1
        ? tb("tomorrow")
        : format.dateTime(localMidnight(value), { weekday: "short", day: "numeric", month: "short", timeZone: TIMEZONE });
  const dates: DateOption[] = upcomingDates(today, DISCOVERY_DAYS).map((value, i) => ({ value, label: dayLabel(value, i) }));
  const dateLabel = dates.find((d) => d.value === date)?.label ?? date;

  const cards = applyFilters(all, filters, tx as Translate);
  const ids = cards.map((c) => c.id);
  const [tables, blocks] = await Promise.all([listTablesForBranches(ids), loadBlocks(db, ids, date)]);

  const rows = cards
    .map((card) => {
      const times = branchSlots(
        { id: card.id, hours: card.hours, bookingSettings: card.bookingSettings, tables: tables.filter((x) => x.branchId === card.id) },
        { date, party: filters.party, now, blocks: blocks.filter((b) => b.branchId === card.id) },
      ).map((s) => s.time);
      return { card, times };
    })
    // Places with free tables first (SPEC 5.2); stable within each group.
    .toSorted((a, b) => Number(b.times.length > 0) - Number(a.times.length > 0));

  const cuisinesPresent = CUISINES.filter((c) => all.some((card) => card.cuisines.includes(c)));
  const hasFilters = Boolean(filters.q || filters.cuisine || filters.price);

  return (
    <>
      <div className="relative z-10 -mt-14 md:-mt-12">
        <SearchForm locale={locale} filters={{ ...filters, date }} dates={dates} basePath={basePath} />
      </div>

      <section aria-labelledby="results-title" className="mt-10 flex flex-col gap-6">
        <FilterChips filters={filters} cuisines={cuisinesPresent} basePath={basePath} />

        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1 border-b border-hairline pb-3">
          <h2 id="results-title" className="font-display text-4xl leading-none font-semibold text-green-950">
            {t("resultsTitle")}
          </h2>
          <p className="text-[13px] text-muted" aria-live="polite">
            {t("resultsCount", { count: rows.length })} · {t("freeOn", { date: dateLabel })}
          </p>
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-[22px] border border-dashed border-hairline bg-cream/60 px-6 py-10">
            <p className="text-[15px] text-muted">{all.length === 0 ? t("emptyCatalog") : t("noResults")}</p>
            {hasFilters && (
              <Link
                href={basePath}
                className="flex h-11 items-center rounded-[12px] border border-green-800 px-4 text-sm font-semibold text-green-800 transition-colors hover:bg-green-800 hover:text-white"
              >
                {t("clearFilters")}
              </Link>
            )}
          </div>
        ) : (
          <ol className="flex flex-col gap-4">
            {rows.map(({ card, times }, index) => (
              <li key={card.id}>
                <RestaurantRow
                  card={card}
                  index={index}
                  locale={locale}
                  date={date}
                  party={filters.party}
                  slots={pickNearSlots(times, filters.time)}
                  freeCount={times.length}
                />
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

export function DiscoverySkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <div className="relative z-10 -mt-14 md:-mt-12">
        <div className="h-[236px] rounded-[22px] border border-hairline bg-surface shadow-[0_18px_50px_-24px_rgb(12_43_34/0.45)] md:h-[84px]" />
      </div>
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className="mt-10 flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[168px] animate-pulse rounded-[22px] border border-hairline bg-surface/70 md:h-[184px]" />
        ))}
      </div>
    </div>
  );
}
