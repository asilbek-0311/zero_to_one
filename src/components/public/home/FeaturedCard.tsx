import { PhoneCall, Star, Zap } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MediaImage } from "@/components/media/MediaImage";
import { Link } from "@/i18n/navigation";
import { DEFAULT_PARTY } from "@/lib/restaurants/params";
import { formatRating } from "@/lib/restaurants/presentation";
import type { BranchCard } from "@/lib/restaurants/queries";
import { cardMeta, isPartnerCard, PartnerBadge, SlotRow } from "./card-parts";

interface FeaturedCardProps {
  /** Always has a real photo (see `pickFeatured`). */
  card: BranchCard & { coverUrl: string };
  date: string;
  party: number;
  time: string | null;
  slots: readonly string[];
  freeCount: number;
  /** First card on the shelf: its photo loads first. */
  eager?: boolean;
}

/**
 * The big shelf card: a large photo with the name on it, how the booking is
 * confirmed, and the nearest times. Only for places with a real photo.
 */
export async function FeaturedCard({ card, date, party, time: wanted, slots, freeCount, eager = false }: FeaturedCardProps) {
  const [t, tx] = await Promise.all([getTranslations("Home"), getTranslations("Taxonomy")]);
  const partner = isPartnerCard(card);
  const { cuisines, district, price } = cardMeta(card, tx);
  const meta = [...cuisines.slice(0, 2), ...(district ? [district] : [])].join(", ");
  const baseQuery: Record<string, string> = { date, ...(party !== DEFAULT_PARTY ? { party: String(party) } : {}) };
  const headingId = `featured-${card.slug}`;

  return (
    <article aria-labelledby={headingId} className="group relative flex h-full flex-col gap-3 rounded-lg bg-surface p-2.5">
      <div className="relative isolate aspect-[4/3] overflow-hidden rounded-[22px] bg-tile-strong">
        <MediaImage
          src={card.coverUrl}
          alt=""
          fill
          sizes="(min-width: 640px) 440px, 86vw"
          preload={eager}
          loading={eager ? "eager" : "lazy"}
          className="-z-10 object-cover transition-transform duration-500 ease-out-expo group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {partner && (
          <span className="absolute top-3 left-3">
            <PartnerBadge label={t("partner")} hint={t("partnerHint")} />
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
        <div className="absolute inset-x-2.5 bottom-2.5 rounded-[18px] bg-coal/85 px-4 py-3 text-white">
          <h3 id={headingId} className="type-h3 line-clamp-1">
            <Link
              href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
              className="rounded-sm after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-lime"
            >
              {card.name}
            </Link>
          </h3>
          <p className="mt-0.5 line-clamp-1 text-sm text-white/80">
            {meta}
            {price && <span className="ml-2 font-semibold text-white">{"$".repeat(price)}</span>}
          </p>
        </div>
      </div>

      <p className={`flex items-center gap-1.5 px-1.5 text-sm font-semibold ${partner ? "text-olive" : "text-muted"}`}>
        {partner ? <Zap aria-hidden size={16} strokeWidth={2.2} /> : <PhoneCall aria-hidden size={15} strokeWidth={2.2} />}
        {partner ? t("instantConfirm") : t("byRequest")}
      </p>

      <SlotRow card={card} baseQuery={baseQuery} slots={slots} freeCount={freeCount} wanted={wanted} t={t} />
    </article>
  );
}
