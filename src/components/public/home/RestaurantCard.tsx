import { PhoneCall, Star } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { ArtTile } from "@/components/art/ArtTile";
import { restaurantArt } from "@/components/art/cuisine-art";
import { Link } from "@/i18n/navigation";
import { DEFAULT_PARTY } from "@/lib/restaurants/params";
import { formatRating, isKnown, localizePerk, OCCASIONS, type PublicLocale } from "@/lib/restaurants/presentation";
import type { BranchCard } from "@/lib/restaurants/queries";
import { cardMeta, formatDistance, isPartnerCard, PartnerBadge, SlotRow } from "./card-parts";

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
}

/**
 * One place in the list. Phones show two per row, so the card is compact
 * there: picture, name, one line of facts and the nearest free time. From
 * `sm` up it has room for three times and the perk line. The name is the
 * main link (it covers the card); a time goes straight to booking.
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
}: RestaurantCardProps) {
  const [t, tx, tc, format] = await Promise.all([
    getTranslations("Home"),
    getTranslations("Taxonomy"),
    getTranslations("Common"),
    getFormatter(),
  ]);
  const partner = isPartnerCard(card);
  const { cuisines, district, price } = cardMeta(card, tx);
  const distance = distanceKm === null ? null : formatDistance(distanceKm, format);
  const perkEntry = Object.entries(card.perks).find(([occasion]) => isKnown(OCCASIONS, occasion));
  const baseQuery: Record<string, string> = { date, ...(party !== DEFAULT_PARTY ? { party: String(party) } : {}) };
  const headingId = `r-${card.slug}`;
  // Phones: the first cuisine and the distance (or district). Wider: two cuisines and the district.
  const phoneMeta = [cuisines[0], distance ?? district].filter(Boolean).join(", ");
  const wideMeta = [...cuisines.slice(0, 2), ...(district ? [district] : [])].join(", ");

  return (
    <article aria-labelledby={headingId} className="group relative flex h-full flex-col rounded-[20px] bg-surface p-1.5 sm:rounded-lg sm:p-3">
      <ArtTile
        art={restaurantArt(card.cuisines, branchIndex, card.slug)}
        photoUrl={card.coverUrl}
        sizes="(min-width: 1024px) 380px, (min-width: 640px) 46vw, 46vw"
        className="aspect-[4/3] rounded-[16px] sm:aspect-[16/10] sm:rounded-[22px]"
        objectClassName="w-[66%] sm:w-[62%]"
        shapeClassName="-right-[6%] -bottom-[34%] h-[128%]"
      >
        {(card.isDemo || partner) && (
          <span className="absolute top-2 left-2 flex flex-wrap gap-1.5 sm:top-3 sm:left-3">
            {card.isDemo && (
              <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink sm:px-3 sm:py-1.5 sm:text-[13px]">{tc("demo")}</span>
            )}
            {partner && (
              <>
                <span className="sm:hidden">
                  <PartnerBadge label={t("partner")} hint={t("partnerHint")} small />
                </span>
                <span className="hidden sm:block">
                  <PartnerBadge label={t("partner")} hint={t("partnerHint")} />
                </span>
              </>
            )}
          </span>
        )}
        {card.rating && (
          <span
            className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-ink tabular sm:top-3 sm:right-3 sm:px-3 sm:py-1.5 sm:text-[13px]"
            aria-label={`${t("rating")}: ${formatRating(card.rating)}`}
          >
            <Star aria-hidden size={13} className="fill-alert-dot text-alert-dot" />
            {formatRating(card.rating)}
          </span>
        )}
      </ArtTile>

      <div className="flex flex-1 flex-col gap-0.5 px-1.5 pt-2.5 pb-3 sm:gap-1 sm:px-2 sm:pt-4 sm:pb-4">
        <h3 id={headingId} className="line-clamp-2 text-[15px] leading-tight font-bold sm:type-h3">
          <Link
            href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
            className="rounded-sm after:absolute after:inset-0 after:rounded-[20px] after:content-[''] sm:after:rounded-lg"
          >
            {card.name}
          </Link>
        </h3>
        <p className="line-clamp-1 text-[13px] leading-snug text-muted sm:hidden">
          {phoneMeta}
          {price && <span className="ml-1.5 font-semibold text-ink-2">{"$".repeat(price)}</span>}
        </p>
        {distance && <p className="hidden text-sm font-semibold text-ink-2 sm:block">{t("fromYou", { distance })}</p>}
        <p className="hidden text-sm leading-relaxed text-muted sm:block">
          {wideMeta}
          {price && (
            <span className="ml-2 font-semibold text-ink-2" title={tx(`price.${price}`)}>
              {"$".repeat(price)}
            </span>
          )}
        </p>
        {perkEntry && (
          <p className="hidden text-sm leading-relaxed text-ink-2 sm:block">
            <span className="font-semibold">{tx(`occasion.${perkEntry[0]}`)}:</span> {localizePerk(perkEntry[1], locale)}
          </p>
        )}
        {card.bookingVia === "joyband" && (
          <p className="mt-0.5 flex items-center gap-1.5 text-xs leading-snug text-muted sm:mt-1 sm:text-[13px]">
            <PhoneCall aria-hidden size={13} strokeWidth={2.2} className="shrink-0" />
            <span className="sm:hidden">{t("byRequestShort")}</span>
            <span className="hidden sm:inline">{t("byRequest")}</span>
          </p>
        )}
      </div>

      <SlotRow card={card} baseQuery={baseQuery} slots={slots} freeCount={freeCount} wanted={wanted} t={t} compactOnPhone />
    </article>
  );
}
