import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ArtTile } from "@/components/art/ArtTile";
import { ALL_CUISINES_ART, cuisineArt, type ArtSpec } from "@/components/art/cuisine-art";
import { Link } from "@/i18n/navigation";
import { discoveryQuery, PRICE_LEVELS, type DiscoveryFilters } from "@/lib/restaurants/params";

interface CuisineTilesProps {
  filters: DiscoveryFilters;
  cuisines: readonly string[];
  /** Page the filter links stay on: the home page or a city page. */
  basePath?: string;
}

/** Cuisine filter as picture tiles. Plain links: shareable and back-button friendly. */
export async function CuisineTiles({ filters, cuisines, basePath = "/" }: CuisineTilesProps) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");

  const tiles: { key: string; label: string; art: ArtSpec; active: boolean; cuisine: string | null }[] = [
    { key: "all", label: t("allCuisines"), art: ALL_CUISINES_ART, active: !filters.cuisine, cuisine: null },
    ...cuisines.map((c) => ({ key: c, label: tx(`cuisine.${c}`), art: cuisineArt(c), active: filters.cuisine === c, cuisine: c })),
  ];

  return (
    <nav aria-label={t("cuisine")} className="no-scrollbar -mx-5 scroll-px-5 snap-x overflow-x-auto px-5 py-2 md:-mx-8 md:scroll-px-8 md:px-8">
      <ul className="flex w-max gap-3">
        {tiles.map(({ key, label, art, active, cuisine }) => (
          <li key={key} className="snap-start">
            <Link
              href={{ pathname: basePath, query: discoveryQuery({ ...filters, cuisine: active ? null : cuisine }) }}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={`group relative block rounded-lg ${active ? "shadow-[0_0_0_3px_var(--color-canvas),0_0_0_6px_var(--color-coal)]" : ""}`}
            >
              <ArtTile
                art={art}
                sizes="180px"
                small
                className="h-36 w-44 rounded-lg md:h-40 md:w-48"
                objectClassName="mt-9 w-[74%]"
                shapeClassName="-right-[14%] -bottom-[26%] h-[112%]"
              >
                <span className="absolute top-3 left-3 rounded-full bg-surface px-3 py-1.5 text-[13px] leading-tight font-semibold text-ink">
                  {label}
                </span>
                {active && (
                  <span className="absolute right-3 bottom-3 flex size-7 items-center justify-center rounded-full bg-coal text-white">
                    <Check aria-hidden size={16} strokeWidth={3} />
                  </span>
                )}
              </ArtTile>
            </Link>
          </li>
        ))}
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
