import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { BranchCard } from "@/lib/restaurants/queries";
import { CUISINES, clampPriceLevel, isKnown, localizePerk, OCCASIONS, type PublicLocale } from "@/lib/restaurants/presentation";
import { DEFAULT_PARTY } from "@/lib/restaurants/params";
import { CoverArt } from "../CoverArt";

interface RestaurantRowProps {
  card: BranchCard;
  index: number;
  locale: PublicLocale;
  date: string;
  party: number;
  slots: readonly string[];
  /** Free slot count for the day (0 = none online). */
  freeCount: number;
}

/**
 * One editorial row in the discovery list: numbered, tone art on the left,
 * details in the middle, free times on the right. The name is the main
 * link; time chips deep-link into the booking widget with the slot chosen.
 */
export async function RestaurantRow({ card, index, locale, date, party, slots, freeCount }: RestaurantRowProps) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");
  const tc = await getTranslations("Common");

  const cuisines = card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`));
  const price = clampPriceLevel(card.priceLevel);
  const meta = [cuisines.slice(0, 2).join(", "), card.district, price ? tx(`price.${price}`) : null].filter(Boolean);
  const perkEntry = Object.entries(card.perks).find(([occasion]) => isKnown(OCCASIONS, occasion));
  const baseQuery = { date, ...(party !== DEFAULT_PARTY ? { party: String(party) } : {}) };
  const headingId = `r-${card.slug}`;

  return (
    <article
      aria-labelledby={headingId}
      className="group relative grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-[22px] border border-hairline bg-surface p-3 transition-[box-shadow,border-color,transform] duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-green-800/30 hover:shadow-[0_22px_40px_-28px_rgb(12_43_34/0.55)] focus-within:border-green-800/40 sm:grid-cols-[168px_minmax(0,1fr)] md:grid-cols-[200px_minmax(0,1fr)_minmax(0,15rem)] md:items-center md:p-4"
    >
      <CoverArt
        coverUrl={card.coverUrl}
        sizes="(min-width: 768px) 200px, (min-width: 640px) 168px, 96px"
        scrim
        toneKey={card.restaurantSlug}
        name={card.restaurantName}
        initialClassName="text-[88px] sm:text-[120px]"
        className="row-span-2 aspect-square rounded-[16px] sm:aspect-[4/3] md:row-span-1"
      >
        <span className="absolute top-2.5 left-3 font-display text-lg leading-none text-ivory/80 tabular sm:text-2xl">
          {String(index + 1).padStart(2, "0")}
        </span>
        {card.isDemo && (
          <span className="absolute bottom-2.5 left-3 rounded-full bg-ivory/90 px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-green-950 uppercase">
            {tc("demo")}
          </span>
        )}
      </CoverArt>

      <div className="flex min-w-0 flex-col gap-1.5 self-start md:self-center">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id={headingId} className="font-display text-[26px] leading-[1.05] font-semibold text-green-950 sm:text-3xl">
            <Link
              href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
              className="rounded-sm after:absolute after:inset-0 after:rounded-[22px] after:content-[''] hover:text-green-800"
            >
              {card.name}
            </Link>
          </h3>
          {card.rating && (
            <span className="shrink-0 text-sm font-semibold text-gold-deep tabular" aria-label={`★ ${card.rating}`}>
              ★ {card.rating}
            </span>
          )}
        </div>
        <p className="text-[13px] text-muted">{meta.join(" · ")}</p>
        {perkEntry && (
          <p className="text-[13px] leading-snug font-medium text-gold-deep">
            <span className="font-semibold">{tx(`occasion.${perkEntry[0]}`)}</span> — {localizePerk(perkEntry[1], locale)}
          </p>
        )}
      </div>

      <div className="relative z-10 col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:col-start-2 md:col-start-3 md:justify-end">
        {slots.length > 0 ? (
          <>
            {slots.map((time) => (
              <Link
                key={time}
                href={{ pathname: `/r/${card.slug}`, query: { ...baseQuery, time } }}
                aria-label={`${card.name}: ${t("slotAt", { time })}`}
                className="flex h-11 min-w-[4.25rem] items-center justify-center rounded-[12px] border border-green-800 bg-surface px-3 text-sm font-bold text-green-800 tabular transition-colors duration-150 hover:bg-green-800 hover:text-white"
              >
                {time}
              </Link>
            ))}
            {freeCount > slots.length && (
              <span className="text-xs text-muted tabular">+{freeCount - slots.length}</span>
            )}
          </>
        ) : (
          <span className="rounded-[12px] bg-cream px-3 py-2 text-xs font-medium text-muted">{t("noSlots")}</span>
        )}
      </div>
    </article>
  );
}
