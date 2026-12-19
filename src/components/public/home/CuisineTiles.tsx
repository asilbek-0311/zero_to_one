import { BriefcaseBusiness, Heart, MoonStar, Music, PartyPopper, Sun, UsersRound, Wind, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ArtTile } from "@/components/art/ArtTile";
import { ALL_CUISINES_ART, cuisineArt, type ArtSpec } from "@/components/art/cuisine-art";
import { Link } from "@/i18n/navigation";
import { moodLabelKey, type Mood, type MoodCount } from "@/lib/restaurants/moods";
import { discoveryQuery, PRICE_LEVELS, type DiscoveryFilters } from "@/lib/restaurants/params";
import { PILL } from "../../ui/styles";

interface CuisineTilesProps {
  filters: DiscoveryFilters;
  cuisines: readonly string[];
  /** Page the filter links stay on: the home page or a city page. */
  basePath?: string;
}

const ROW = "no-scrollbar -mx-5 scroll-px-5 snap-x overflow-x-auto px-5 py-1 md:-mx-8 md:scroll-px-8 md:px-8";
const chipTone = (active: boolean) => (active ? PILL.on : PILL.off);

/**
 * Cuisine filter as one swipeable row of chips, each with a small round dish.
 * Plain links: shareable and back-button friendly.
 */
export async function CuisineTiles({ filters, cuisines, basePath = "/" }: CuisineTilesProps) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");

  const tiles: { key: string; label: string; art: ArtSpec; active: boolean; cuisine: string | null }[] = [
    { key: "all", label: t("allCuisines"), art: ALL_CUISINES_ART, active: !filters.cuisine, cuisine: null },
    ...cuisines.map((c) => ({ key: c, label: tx(`cuisine.${c}`), art: cuisineArt(c), active: filters.cuisine === c, cuisine: c })),
  ];

  return (
    <nav aria-label={t("cuisine")} className={ROW}>
      <ul className="flex w-max gap-2">
        {tiles.map(({ key, label, art, active, cuisine }) => (
          <li key={key} className="snap-start">
            <Link
              href={{ pathname: basePath, query: discoveryQuery({ ...filters, cuisine: active ? null : cuisine }) }}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={`group ${PILL.base} ${chipTone(active)} h-12 gap-2.5 pr-4.5 pl-1.5 active:scale-[0.97]`}
            >
              <ArtTile
                art={art}
                sizes="40px"
                small
                className="size-9 shrink-0 rounded-full"
                objectClassName="w-[96%]"
                shapeClassName="-right-[20%] -bottom-[30%] h-[110%]"
              />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const MOOD_ICON: Record<Mood, LucideIcon> = {
  "date-night": Heart,
  family: UsersRound,
  friends: PartyPopper,
  business: BriefcaseBusiness,
  "live-music": Music,
  terrace: Sun,
  hookah: Wind,
  "open-late": MoonStar,
};

interface MoodChipsProps {
  filters: DiscoveryFilters;
  moods: readonly MoodCount[];
  basePath?: string;
}

/** Moods with enough real places behind them, as one swipeable row. */
export async function MoodChips({ filters, moods, basePath = "/" }: MoodChipsProps) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");
  return (
    <nav aria-label={t("moods")} className={ROW}>
      <ul className="flex w-max gap-2">
        {moods.map(({ mood, count }) => {
          const active = filters.mood === mood;
          const Icon = MOOD_ICON[mood];
          return (
            <li key={mood} className="snap-start">
              <Link
                href={{ pathname: basePath, query: discoveryQuery({ ...filters, mood: active ? null : mood }) }}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={`${PILL.base} ${chipTone(active)} active:scale-[0.97]`}
              >
                <Icon aria-hidden size={18} strokeWidth={2.2} />
                {tx(moodLabelKey(mood) as never)}
                <span className={`text-xs font-medium tabular ${active ? "text-white/70" : "text-muted"}`}>{count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Price filter as a small segmented control. */
export async function PriceFilter({ filters, basePath = "/" }: Omit<CuisineTilesProps, "cuisines">) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");
  return (
    <nav aria-label={t("price")} className="flex items-center gap-3">
      <span className="text-sm font-medium text-muted">{t("price")}</span>
      <ul className="flex rounded-full bg-surface p-1">
        {PRICE_LEVELS.map((level) => {
          const active = filters.price === level;
          return (
            <li key={level}>
              <Link
                href={{ pathname: basePath, query: discoveryQuery({ ...filters, price: active ? null : level }) }}
                scroll={false}
                aria-current={active ? "true" : undefined}
                aria-label={`${t("price")}: ${t("priceUpTo", { level: tx(`price.${level}`) })}`}
                title={tx(`price.${level}`)}
                className={`flex h-11 min-w-12 items-center justify-center rounded-full px-2.5 text-sm font-semibold transition-colors ${
                  active ? "bg-coal text-white" : "text-ink-2 hover:bg-tile"
                }`}
              >
                {"$".repeat(level)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
