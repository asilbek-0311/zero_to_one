import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { discoveryQuery, type DiscoveryFilters } from "@/lib/restaurants/params";
import type { BranchCard } from "@/lib/restaurants/queries";
import { pickNearSlots } from "@/lib/restaurants/slots-loader";
import { FeaturedCard } from "./FeaturedCard";

export interface RailRow {
  card: BranchCard;
  times: string[];
}

interface FeaturedRailProps {
  rows: readonly RailRow[];
  date: string;
  filters: DiscoveryFilters;
  showAllPartners: boolean;
  basePath?: string;
}

const hasPhoto = (row: RailRow): row is RailRow & { card: BranchCard & { coverUrl: string } } => Boolean(row.card.coverUrl);

/**
 * The "Featured" shelf of food and booking apps: big swipeable photo cards of
 * the places we vouch for (partners first). The next card peeks in from the
 * right so it reads as swipeable.
 */
export async function FeaturedRail({ rows, date, filters, showAllPartners, basePath = "/" }: FeaturedRailProps) {
  const t = await getTranslations("Home");
  const withPhotos = rows.filter(hasPhoto);
  if (withPhotos.length === 0) return null;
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
          {withPhotos.map(({ card, times }, i) => (
            <li key={card.id} className="w-[86vw] max-w-[440px] shrink-0 snap-start sm:w-[440px]">
              <FeaturedCard
                card={card}
                date={date}
                party={filters.party}
                time={filters.time}
                slots={pickNearSlots(times, filters.time)}
                freeCount={times.length}
                eager={i === 0}
              />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
