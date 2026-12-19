import { BadgeCheck, PhoneCall, Star } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArtTile } from "@/components/art/ArtTile";
import { restaurantArt } from "@/components/art/cuisine-art";
import { Link } from "@/i18n/navigation";
import { DEFAULT_PARTY } from "@/lib/restaurants/params";
import { CUISINES, clampPriceLevel, formatRating, isKnown, localizePerk, OCCASIONS, type PublicLocale } from "@/lib/restaurants/presentation";
import type { BranchCard } from "@/lib/restaurants/queries";

interface RestaurantCardProps {
  card: BranchCard;
  /** Place among the restaurant's branches; picks which of its dishes to show. */
  branchIndex: number;
  locale: PublicLocale;
  date: string;
  party: number;
  /** The time the guest asked for, to highlight an exact match. */
  time: string | null;
  slots: readonly string[];
  /** Free slot count for the day (0 = none online). */
  freeCount: number;
  /** Kilometres from the guest when "near me" is on. */
  distanceKm?: number | null;
  /** Keeps heading ids unique when a card shows twice (featured rail and list). */
  headingPrefix?: string;
}

type NumberFormatter = Awaited<ReturnType<typeof getFormatter>>;

/** "350 m" under a kilometre (to 50 m), "2.4 km" above, in the page's language. */
function formatDistance(km: number, format: NumberFormatter): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 50) * 50);
    return format.number(meters, { style: "unit", unit: "meter" });
  }
  return format.number(km, { style: "unit", unit: "kilometer", maximumFractionDigits: km < 10 ? 1 : 0 });
}

/**
 * One place: picture, name, and the nearest free times. The name is the main
 * link (it covers the card); a time goes straight to booking with it chosen.
 */
export async function RestaurantCard({
  card,
  branchIndex,
  locale,
  date,
  party,
  time: wanted,
  slots,
  freeCount,
  distanceKm = null,
  headingPrefix = "r",
}: RestaurantCardProps) {
  const [t, tx, tc, format] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Taxonomy"),
    getTranslations("Common"),
    getFormatter(),
  ]);
  const isPartner = card.bookingVia === "restaurant" && !card.isDemo;

  const cuisines = card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`));
  const district = card.district
    ? tx.has(`district.${card.district}` as never)
      ? tx(`district.${card.district}` as never)
      : card.district
    : null;
  const meta = [...cuisines.slice(0, 2), ...(district ? [district] : [])].join(", ");
  const price = clampPriceLevel(card.priceLevel);
  const perkEntry = Object.entries(card.perks).find(([occasion]) => isKnown(OCCASIONS, occasion));
  const baseQuery = { date, ...(party !== DEFAULT_PARTY ? { party: String(party) } : {}) };
  const headingId = `${headingPrefix}-${card.slug}`;
  const distance = distanceKm === null ? null : formatDistance(distanceKm, format);

  return (
    <article aria-labelledby={headingId} className="group relative flex h-full flex-col rounded-lg bg-surface p-3">
      <ArtTile
        art={restaurantArt(card.cuisines, branchIndex, card.slug)}
        photoUrl={card.coverUrl}
        sizes="(min-width: 1024px) 380px, (min-width: 640px) 46vw, 92vw"
        className="aspect-[16/10] rounded-[22px]"
        objectClassName="w-[62%]"
        shapeClassName="-right-[6%] -bottom-[34%] h-[128%]"
      >
        {(card.isDemo || isPartner) && (
          <span className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {card.isDemo && (
              <span className="rounded-full bg-surface px-3 py-1.5 text-[13px] leading-tight font-semibold text-ink">{tc("demo")}</span>
            )}
            {isPartner && (
              <span
                title={t("partnerHint")}
                className="flex items-center gap-1.5 rounded-full bg-coal py-1.5 pr-3 pl-2 text-[13px] leading-tight font-semibold text-white"
              >
                <BadgeCheck aria-hidden size={16} strokeWidth={2.2} className="text-lime" />
                {t("partner")}
                <span className="sr-only">: {t("partnerHint")}</span>
              </span>
            )}
          </span>
        )}
        {card.rating && (
          <span
            className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-surface px-3 py-1.5 text-[13px] leading-tight font-bold text-ink tabular"
            aria-label={`${t("rating")}: ${formatRating(card.rating)}`}
          >
            <Star aria-hidden size={14} className="fill-alert-dot text-alert-dot" />
            {formatRating(card.rating)}
          </span>
        )}
      </ArtTile>

      <div className="flex flex-1 flex-col gap-1 px-2 pt-4 pb-4">
        <h3 id={headingId} className="type-h3">
          <Link
            href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
            className="rounded-sm after:absolute after:inset-0 after:rounded-lg after:content-['']"
          >
            {card.name}
          </Link>
        </h3>
        {distance && <p className="text-sm font-semibold text-ink-2">{t("fromYou", { distance })}</p>}
        <p className="text-sm leading-relaxed text-muted">
          {meta}
          {price && (
            <span className="ml-2 font-semibold text-ink-2" title={tx(`price.${price}`)}>
              {"$".repeat(price)}
            </span>
          )}
        </p>
        {perkEntry && (
          <p className="text-sm leading-relaxed text-ink-2">
            <span className="font-semibold">{tx(`occasion.${perkEntry[0]}`)}:</span> {localizePerk(perkEntry[1], locale)}
          </p>
        )}
        {card.bookingVia === "joyband" && (
          <p className="mt-1 flex items-center gap-1.5 text-[13px] leading-snug text-muted">
            <PhoneCall aria-hidden size={14} strokeWidth={2.2} className="shrink-0" />
            {t("byRequest")}
          </p>
        )}
      </div>

      <div className="relative z-10 grid grid-cols-4 gap-1.5">
        {slots.length > 0 ? (
          <>
            {slots.slice(0, 3).map((time) => (
              <Link
                key={time}
                href={{ pathname: `/r/${card.slug}`, query: { ...baseQuery, time } }}
                aria-label={`${card.name}: ${t("slotAt", { time })}`}
                className={`flex h-12 items-center justify-center rounded-full text-[15px] font-semibold tabular transition-colors duration-150 ${
                  time === wanted ? "bg-coal text-white hover:bg-coal-deep" : "bg-tile text-ink hover:bg-coal hover:text-white"
                }`}
              >
                {time}
              </Link>
            ))}
            {freeCount > 3 && (
              <Link
                href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
                aria-label={`${card.name}: ${t("moreTimes", { count: freeCount - 3 })}`}
                className="flex h-12 items-center justify-center rounded-full text-[15px] font-semibold text-olive tabular transition-colors hover:bg-tile"
              >
                +{freeCount - 3}
              </Link>
            )}
          </>
        ) : (
          <span className="col-span-4 flex h-12 items-center justify-center rounded-full bg-tile px-4 text-sm font-medium text-muted">{t("noSlots")}</span>
        )}
      </div>
    </article>
  );
}
