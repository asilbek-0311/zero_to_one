import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { discoveryQuery, type DiscoveryFilters } from "@/lib/restaurants/params";
import type { PublicLocale } from "@/lib/restaurants/presentation";
import { pickNearSlots } from "@/lib/restaurants/slots-loader";
import type { BranchCard } from "@/lib/restaurants/queries";
import { RestaurantCard } from "./RestaurantCard";

export interface RailRow {
  card: BranchCard;
  times: string[];
  branchIndex: number;
}

interface FeaturedRailProps {
  rows: readonly RailRow[];
  locale: PublicLocale;
  date: string;
  filters: DiscoveryFilters;
  showAllPartners: boolean;
  basePath?: string;
}

/**
 * The "Featured" row of food and booking apps: a swipeable shelf of the places
 * we vouch for (direct partners first, then places with real photos).
 */
export async function FeaturedRail({ rows, locale, date, filters, showAllPartners, basePath = "/" }: FeaturedRailProps) {
  const t = await getTranslations("Home");
  return (
    <section aria-labelledby="featured-title" className="mt-12 flex flex-col gap-5 md:mt-16">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="flex max-w-xl flex-col gap-1.5">
          <h2 id="featured-title" className="type-h1">
            {t("featuredTitle")}
          </h2>
          <p className="text-[15px] leading-relaxed text-muted">{t("featuredBody")}</p>
        </div>
        {showAllPartners && (
          <Link
            href={{ pathname: basePath, query: discoveryQuery({ ...filters, partner: true }) }}
            scroll={false}
            className="group inline-flex min-h-11 items-center gap-2 rounded-full px-1 text-[15px] font-semibold text-olive hover:text-ink"
          >
            {t("seeAllPartners")}
            <ArrowRight aria-hidden size={18} strokeWidth={2.2} className="transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      <div className="no-scrollbar -mx-5 scroll-px-5 snap-x snap-mandatory overflow-x-auto px-5 pb-2 md:-mx-8 md:scroll-px-8 md:px-8">
        <ol className="flex w-max gap-4">
          {rows.map(({ card, times, branchIndex }) => (
            <li key={card.id} className="w-[82vw] max-w-[380px] shrink-0 snap-start sm:w-[360px]">
              <RestaurantCard
                card={card}
                branchIndex={branchIndex}
                locale={locale}
                date={date}
                party={filters.party}
                time={filters.time}
                slots={pickNearSlots(times, filters.time)}
                freeCount={times.length}
                headingPrefix="featured"
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
