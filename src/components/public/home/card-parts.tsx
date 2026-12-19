import { BadgeCheck } from "lucide-react";
import type { getFormatter, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { CUISINES, clampPriceLevel, isKnown } from "@/lib/restaurants/presentation";
import type { BranchCard } from "@/lib/restaurants/queries";

type Translator = Awaited<ReturnType<typeof getTranslations>>;
type Formatter = Awaited<ReturnType<typeof getFormatter>>;

/** "350 m" under a kilometre (to 50 m), "2.4 km" above, in the page's language. */
export function formatDistance(km: number, format: Formatter): string {
  if (km < 1) {
    const meters = Math.max(50, Math.round((km * 1000) / 50) * 50);
    return format.number(meters, { style: "unit", unit: "meter" });
  }
  return format.number(km, { style: "unit", unit: "kilometer", maximumFractionDigits: km < 10 ? 1 : 0 });
}

export interface CardMeta {
  cuisines: string[];
  district: string | null;
  price: number | null;
}

/** Localised cuisines (known ones), district and price level of a card. */
export function cardMeta(card: BranchCard, tx: Translator): CardMeta {
  const district = card.district
    ? tx.has(`district.${card.district}` as never)
      ? tx(`district.${card.district}` as never)
      : card.district
    : null;
  return {
    cuisines: card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}`)),
    district,
    price: clampPriceLevel(card.priceLevel),
  };
}

/** Direct partner: the restaurant confirms itself, right away. */
export function isPartnerCard(card: BranchCard): boolean {
  return card.bookingVia === "restaurant" && !card.isDemo;
}

export function PartnerBadge({ label, hint, small = false }: { label: string; hint: string; small?: boolean }) {
  return (
    <span
      title={hint}
      className={`flex items-center gap-1.5 rounded-full bg-coal font-semibold text-white ${
        small ? "py-1 pr-2.5 pl-1.5 text-xs" : "py-1.5 pr-3 pl-2 text-[13px] leading-tight"
      }`}
    >
      <BadgeCheck aria-hidden size={small ? 14 : 16} strokeWidth={2.2} className="text-lime" />
      {label}
      <span className="sr-only">: {hint}</span>
    </span>
  );
}

interface SlotRowProps {
  card: BranchCard;
  baseQuery: Record<string, string>;
  slots: readonly string[];
  freeCount: number;
  wanted: string | null;
  t: Translator;
  /** Phones in the 2-column list: only the nearest time, full width. */
  compactOnPhone?: boolean;
}

const SLOT = "flex items-center justify-center rounded-full font-semibold tabular transition-colors duration-150";

/** Nearest free times; each one goes straight to booking with it chosen. */
export function SlotRow({ card, baseQuery, slots, freeCount, wanted, t, compactOnPhone = false }: SlotRowProps) {
  if (slots.length === 0) {
    return (
      <span className="relative z-10 flex min-h-11 items-center justify-center rounded-full bg-tile px-3 text-center text-[13px] leading-snug font-medium text-muted sm:h-12 sm:text-sm">
        {t("noSlots")}
      </span>
    );
  }
  const tone = (time: string) => (time === wanted ? "bg-coal text-white hover:bg-coal-deep" : "bg-tile text-ink hover:bg-coal hover:text-white");
  const href = (time: string) => ({ pathname: `/r/${card.slug}`, query: { ...baseQuery, time } });
  return (
    <div className="relative z-10">
      {compactOnPhone && (
        <Link
          href={href(slots[0])}
          aria-label={`${card.name}: ${t("slotAt", { time: slots[0] })}`}
          className={`${SLOT} group/slot h-11 w-full text-[15px] sm:hidden ${tone(slots[0])}`}
        >
          {slots[0]}
          {freeCount > 1 && (
            <span className={`ml-1.5 text-xs font-medium ${slots[0] === wanted ? "text-white/70" : "text-olive group-hover/slot:text-white/70"}`}>
              +{freeCount - 1}
            </span>
          )}
        </Link>
      )}
      <div className={`grid-cols-4 gap-1.5 ${compactOnPhone ? "hidden sm:grid" : "grid"}`}>
        {slots.slice(0, 3).map((time) => (
          <Link key={time} href={href(time)} aria-label={`${card.name}: ${t("slotAt", { time })}`} className={`${SLOT} h-12 text-[15px] ${tone(time)}`}>
            {time}
          </Link>
        ))}
        {freeCount > 3 && (
          <Link
            href={{ pathname: `/r/${card.slug}`, query: baseQuery }}
            aria-label={`${card.name}: ${t("moreTimes", { count: freeCount - 3 })}`}
            className={`${SLOT} h-12 text-[15px] text-olive hover:bg-tile`}
          >
            +{freeCount - 3}
          </Link>
        )}
      </div>
    </div>
  );
}
