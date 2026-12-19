import { getFormatter, getTranslations } from "next-intl/server";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { listListings } from "@/lib/listings/queries";
import { searchKey, searchListings } from "@/lib/listings/search";
import { clampDate, upcomingDates } from "@/lib/restaurants/dates";
import { NEAR_COOKIE, parseNearCookie } from "@/lib/restaurants/geo";
import { availableMoods, matchesMood } from "@/lib/restaurants/moods";
import {
  discoveryQuery,
  LISTINGS_STEP,
  parseDiscoveryParams,
  parseShown,
  type DiscoveryFilters,
} from "@/lib/restaurants/params";
import { CUISINES, FEATURES, isKnown, type PublicLocale } from "@/lib/restaurants/presentation";
import { listPublishedBranches, listTablesForBranches, showDemo, type BranchCard } from "@/lib/restaurants/queries";
import { cardDistance, orderCards, pickFeatured } from "@/lib/restaurants/ranking";
import { branchSlots, loadBlocks, pickNearSlots } from "@/lib/restaurants/slots-loader";
import { localMidnight, TIMEZONE, toLocalDate } from "@/lib/time";
import { branchIndexOf } from "../../art/cuisine-art";
import { Object3D } from "../../art/Object3D";
import { BTN } from "../../ui/styles";
import { Listings } from "../listings/Listings";
import { CuisineTiles, MoodChips, PriceFilter } from "./CuisineTiles";
import { FeaturedRail } from "./FeaturedRail";
import { QuickFilters } from "./QuickFilters";
import { RestaurantCard } from "./RestaurantCard";
import { SearchForm, type DateOption } from "./SearchForm";

/** Days offered in the home date picker. */
const DISCOVERY_DAYS = 14;
/** Cards on the featured shelf, and the fewest worth a shelf. */
const FEATURED_MAX = 8;
const FEATURED_MIN = 1;

type Translate = (key: string) => string;

function applyFilters(cards: readonly BranchCard[], filters: DiscoveryFilters, tx: Translate): BranchCard[] {
  const words = searchKey(filters.q).split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (filters.partner && card.bookingVia !== "restaurant") return false;
    if (filters.mood && !matchesMood(card, filters.mood)) return false;
    if (filters.cuisine && !card.cuisines.includes(filters.cuisine)) return false;
    if (filters.price && (card.priceLevel ?? 0) > filters.price) return false;
    if (words.length === 0) return true;
    const labels = [
      ...card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`)),
      ...card.features.filter((f) => isKnown(FEATURES, f)).map((f) => tx(`feature.${f}`)),
      card.district ? tx(`district.${card.district}` as never) : "",
    ];
    const haystack = `${card.searchText} ${searchKey(labels.join(" "))}`;
    return words.every((word) => haystack.includes(word));
  });
}

const siblingNames = (all: readonly BranchCard[], card: BranchCard) =>
  all.filter((other) => other.restaurantSlug === card.restaurantSlug && other.id !== card.id).map((other) => other.name);

interface DiscoveryProps {
  locale: PublicLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  /** Optional city slug filter (for `/[locale]/[city]` pages). */
  city?: string;
  basePath?: string;
}

/**
 * Search form, cuisine filters, bookable restaurants (with pagination & live
 * free slots for the visible page), and any remaining phone-only listings.
 */
export async function Discovery({ locale, searchParams, city, basePath = "/" }: DiscoveryProps) {
  const raw = await searchParams;
  const filters = parseDiscoveryParams(raw);
  const shown = parseShown(raw);
  await connection();
  const cookieStore = await cookies();
  // Only the rounded position from our own cookie; nothing about it is logged.
  const origin = filters.near ? parseNearCookie(cookieStore.get(NEAR_COOKIE)?.value) : null;
  const now = new Date();
  const today = toLocalDate(now);
  const date = clampDate(filters.date, today, DISCOVERY_DAYS - 1);

  const listed = !city || city === "tashkent";
  const [t, tl, tx, tb, format, published, known] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Listings"),
    getTranslations("Taxonomy"),
    getTranslations("Booking"),
    getFormatter(),
    listPublishedBranches(showDemo()),
    // Any remaining places not yet promoted into bookable branches.
    listed ? listListings() : [],
  ]);
  const all = city ? published.filter((card) => card.city.toLowerCase() === city.toLowerCase()) : published;
  const hasBookableCatalog = all.length > 0;
  const hasPriceLevels = all.some((card) => card.priceLevel !== null);

  const dayLabel = (value: string, index: number) =>
    index === 0
      ? tb("today")
      : index === 1
        ? tb("tomorrow")
        : format.dateTime(localMidnight(value), { weekday: "short", day: "numeric", month: "short", timeZone: TIMEZONE });
  const dates: DateOption[] = upcomingDates(today, DISCOVERY_DAYS).map((value, i) => ({ value, label: dayLabel(value, i) }));
  const dateLabel = dates.find((d) => d.value === date)?.label ?? date;

  const filteredCards = hasBookableCatalog ? orderCards(applyFilters(all, filters, tx as Translate), origin) : [];
  const visibleCards = filteredCards.slice(0, shown);
  const moreBookable = filteredCards.length - visibleCards.length;
  const hasPartners = all.some((card) => card.bookingVia === "restaurant");

  const hasFilters = Boolean(filters.q || filters.cuisine || filters.partner || filters.mood || (hasPriceLevels && filters.price));
  // A shared link may name a mood that has too few places now: keep it so the list still filters.
  const commonMoods = availableMoods(all);
  const activeMood = filters.mood;
  const moods =
    activeMood && !commonMoods.some((m) => m.mood === activeMood)
      ? [...commonMoods, { mood: activeMood, count: all.filter((card) => matchesMood(card, activeMood)).length }]
      : commonMoods;
  // The shelf is for browsing: it steps aside once the guest searches or sorts.
  const featuredPick = hasFilters || origin ? [] : pickFeatured(all, FEATURED_MAX);
  const featuredCards = featuredPick.length >= FEATURED_MIN ? featuredPick : [];

  const timesById = new Map<string, string[]>();
  const slotCards = [...new Map([...visibleCards, ...featuredCards].map((c) => [c.id, c])).values()];
  if (slotCards.length > 0) {
    const ids = slotCards.map((c) => c.id);
    const [tables, blocks] = await Promise.all([listTablesForBranches(ids), loadBlocks(db, ids, date)]);
    for (const card of slotCards) {
      const times = branchSlots(
        { id: card.id, hours: card.hours, bookingSettings: card.bookingSettings, tables: tables.filter((x) => x.branchId === card.id) },
        { date, party: filters.party, now, blocks: blocks.filter((b) => b.branchId === card.id) },
      ).map((s) => s.time);
      timesById.set(card.id, times);
    }
  }
  const rows = visibleCards
    .map((card) => ({ card, times: timesById.get(card.id) ?? [] }))
    // Places with free tables first (SPEC 5.2); stable within each group.
    .toSorted((a, b) => Number(b.times.length > 0) - Number(a.times.length > 0));
  const featuredRows = featuredCards.map((card) => ({ card, times: timesById.get(card.id) ?? [] }));

  const listingLabels = (l: { district: string; cuisines: string[] }) => [
    tx(`district.${l.district}` as never),
    ...l.cuisines.map((c) => tx(`cuisine.${c}` as never)),
  ];
  const listings = filters.partner || filters.mood || (hasPriceLevels && filters.price) ? [] : searchListings(known, filters, listingLabels);
  const listedCuisines = new Set(known.flatMap((l) => l.cuisines));

  const cuisinesPresent = CUISINES.filter((c) => listedCuisines.has(c) || all.some((card) => card.cuisines.includes(c)));

  return (
    <>
      <div className="relative z-10 -mt-14">
        <SearchForm locale={locale} filters={{ ...filters, date }} dates={dates} basePath={basePath} />
      </div>

      <section aria-labelledby="cuisine-title" className="mt-10 flex flex-col gap-2.5 md:mt-12">
        <h2 id="cuisine-title" className="type-h3 mb-1">
          {t("cuisineTitle")}
        </h2>
        <CuisineTiles filters={filters} cuisines={cuisinesPresent} basePath={basePath} />
        {moods.length > 0 && <MoodChips filters={filters} moods={moods} basePath={basePath} />}
      </section>

      {featuredRows.length > 0 && (
        <FeaturedRail rows={featuredRows} date={date} filters={filters} showAllPartners={hasPartners} basePath={basePath} />
      )}

      {hasBookableCatalog && (
        <section aria-labelledby="results-title" className="mt-12 flex flex-col gap-5 md:mt-16 md:gap-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
            <div className="flex flex-col gap-1.5">
              <h2 id="results-title" className="type-h1">
                {t("resultsTitle")}
              </h2>
              <p className="text-[15px] text-muted" aria-live="polite">
                {t("resultsSummary", { count: filteredCards.length, date: dateLabel })}
              </p>
            </div>
            {hasPriceLevels && <PriceFilter filters={filters} basePath={basePath} />}
          </div>
          <QuickFilters filters={filters} nearActive={origin !== null} hasPartners={hasPartners} basePath={basePath} />

          {rows.length === 0 && listings.length > 0 ? (
            <p className="rounded-lg bg-surface px-6 py-5 text-base leading-relaxed text-muted">{tl("onlineNone")}</p>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-5 rounded-xl bg-surface px-6 py-12 text-center">
              <Object3D name="plate" sizes="260px" className="w-60" />
              <p className="max-w-sm text-base leading-relaxed text-muted">{t("noResults")}</p>
              {hasFilters && (
                <Link href={basePath} className={BTN.primary}>
                  {t("clearFilters")}
                </Link>
              )}
            </div>
          ) : (
            <>
              <ol className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
                {rows.map(({ card, times }) => (
                  <li key={card.id}>
                    <RestaurantCard
                      card={card}
                      branchIndex={branchIndexOf(card.name, siblingNames(all, card))}
                      locale={locale}
                      date={date}
                      party={filters.party}
                      time={filters.time}
                      slots={pickNearSlots(times, filters.time)}
                      freeCount={times.length}
                      distanceKm={cardDistance(card, origin)}
                    />
                  </li>
                ))}
              </ol>

              {moreBookable > 0 && (
                <Link
                  href={{ pathname: basePath, query: { ...discoveryQuery(filters), show: String(shown + LISTINGS_STEP) } }}
                  scroll={false}
                  className={`${BTN.primary} self-center px-9`}
                >
                  {tl("more", { count: Math.min(moreBookable, LISTINGS_STEP) })}
                </Link>
              )}
            </>
          )}
        </section>
      )}

      {listings.length > 0 ? (
        <Listings listings={listings} shown={shown} filters={filters} basePath={basePath} />
      ) : !hasBookableCatalog ? (
        <div className="mt-12 flex flex-col items-center gap-5 rounded-xl bg-surface px-6 py-12 text-center md:mt-16">
          <Object3D name="plate" sizes="260px" className="w-60" />
          <p className="max-w-sm text-base leading-relaxed text-muted">{known.length === 0 ? t("emptyCatalog") : t("noResults")}</p>
          {hasFilters && (
            <Link href={basePath} className={BTN.primary}>
              {t("clearFilters")}
            </Link>
          )}
        </div>
      ) : null}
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
      <div className="mt-16 flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 w-32 shrink-0 animate-pulse rounded-full bg-tile-strong" />
        ))}
      </div>
      <div className="mt-16 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[260px] animate-pulse rounded-[20px] bg-surface sm:h-[400px] sm:rounded-lg" />
        ))}
      </div>
    </div>
  );
}
