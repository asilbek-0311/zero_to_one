import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Link } from "@/i18n/navigation";
import { clampDate, upcomingDates } from "@/lib/restaurants/dates";
import { listListings } from "@/lib/listings/queries";
import { searchListings } from "@/lib/listings/search";
import { parseDiscoveryParams, parseShown } from "@/lib/restaurants/params";
import { CUISINES, type PublicLocale } from "@/lib/restaurants/presentation";
import { localMidnight, TIMEZONE, toLocalDate } from "@/lib/time";
import { Object3D } from "../../art/Object3D";
import { BTN } from "../../ui/styles";
import { Listings } from "../listings/Listings";
import { CuisineTiles } from "./CuisineTiles";
import { SearchForm, type DateOption } from "./SearchForm";

/** Days offered in the home date picker. */
const DISCOVERY_DAYS = 14;

interface DiscoveryProps {
  locale: PublicLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  /** Optional city slug filter (for `/[locale]/[city]` pages). */
  city?: string;
  basePath?: string;
}

/**
 * Search form, cuisine filters and the restaurant directory (listings).
 * Bookable restaurants are not shown on the home page; the directory is the
 * phone-only list of Tashkent places. Reads the URL, so it renders per request
 * inside <Suspense>; the list itself comes from the cache.
 */
export async function Discovery({ locale, searchParams, city, basePath = "/" }: DiscoveryProps) {
  const raw = await searchParams;
  const filters = parseDiscoveryParams(raw);
  await connection();
  const now = new Date();
  const today = toLocalDate(now);
  const date = clampDate(filters.date, today, DISCOVERY_DAYS - 1);

  const listed = !city || city === "tashkent";
  const [t, tx, tb, format, known] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Taxonomy"),
    getTranslations("Booking"),
    getFormatter(),
    // Real places we only have a phone for. All of them are in Tashkent.
    listed ? listListings() : [],
  ]);

  const dayLabel = (value: string, index: number) =>
    index === 0
      ? tb("today")
      : index === 1
        ? tb("tomorrow")
        : format.dateTime(localMidnight(value), { weekday: "short", day: "numeric", month: "short", timeZone: TIMEZONE });
  const dates: DateOption[] = upcomingDates(today, DISCOVERY_DAYS).map((value, i) => ({ value, label: dayLabel(value, i) }));

  const listingLabels = (l: { district: string; cuisines: string[] }) => [tx(`district.${l.district}` as never), ...l.cuisines.map((c) => tx(`cuisine.${c}` as never))];
  const listings = searchListings(known, filters, listingLabels);
  const listedCuisines = new Set(known.flatMap((l) => l.cuisines));

  const cuisinesPresent = CUISINES.filter((c) => listedCuisines.has(c));
  const hasFilters = Boolean(filters.q || filters.cuisine);

  return (
    <>
      <div className="relative z-10 -mt-14">
        <SearchForm locale={locale} filters={{ ...filters, date }} dates={dates} basePath={basePath} />
      </div>

      <section aria-labelledby="cuisine-title" className="mt-12 flex flex-col gap-5 md:mt-16">
        <h2 id="cuisine-title" className="type-h2">
          {t("cuisineTitle")}
        </h2>
        <CuisineTiles filters={filters} cuisines={cuisinesPresent} basePath={basePath} />
      </section>

      {listings.length > 0 ? (
        <Listings listings={listings} shown={parseShown(raw)} filters={filters} basePath={basePath} />
      ) : (
        <div className="mt-12 flex flex-col items-center gap-5 rounded-xl bg-surface px-6 py-12 text-center md:mt-16">
          <Object3D name="plate" sizes="260px" className="w-60" />
          <p className="max-w-sm text-base leading-relaxed text-muted">{known.length === 0 ? t("emptyCatalog") : t("noResults")}</p>
          {hasFilters && (
            <Link href={basePath} className={BTN.primary}>
              {t("clearFilters")}
            </Link>
          )}
        </div>
      )}
    </>
  );
}

export function DiscoverySkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <div className="relative z-10 -mt-14 h-[370px] rounded-lg bg-surface shadow-float sm:h-[236px] lg:h-[92px]" />
      <p className="sr-only" role="status">
        {label}
      </p>
      <div className="mt-16 flex gap-3 overflow-hidden">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-36 w-44 shrink-0 animate-pulse rounded-lg bg-tile-strong md:h-40 md:w-48" />
        ))}
      </div>
      <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-[400px] animate-pulse rounded-lg bg-surface" />
        ))}
      </div>
    </div>
  );
}
