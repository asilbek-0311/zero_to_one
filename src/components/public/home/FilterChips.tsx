import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { discoveryQuery, PRICE_LEVELS, type DiscoveryFilters } from "@/lib/restaurants/params";

interface FilterChipsProps {
  filters: DiscoveryFilters;
  cuisines: readonly string[];
  basePath?: string;
}

const chip =
  "flex h-10 shrink-0 items-center rounded-full border px-4 text-[13px] font-semibold whitespace-nowrap transition-colors duration-150";
const on = "border-green-800 bg-green-800 text-white";
const off = "border-hairline bg-surface text-ink hover:border-green-800/60 hover:bg-green-100/50";

/** Cuisine and price filters as links: shareable, back-button friendly. */
export async function FilterChips({ filters, cuisines, basePath = "/" }: FilterChipsProps) {
  const t = await getTranslations("Home");
  const tx = await getTranslations("Taxonomy");
  const href = (patch: Partial<DiscoveryFilters>) => ({ pathname: basePath, query: discoveryQuery({ ...filters, ...patch }) });

  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <nav aria-label={t("cuisine")} className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
        <ul className="flex gap-2">
          <li>
            <Link
              href={href({ cuisine: null })}
              scroll={false}
              aria-current={!filters.cuisine ? "true" : undefined}
              className={`${chip} ${!filters.cuisine ? on : off}`}
            >
              {t("allCuisines")}
            </Link>
          </li>
          {cuisines.map((c) => (
            <li key={c}>
              <Link
                href={href({ cuisine: filters.cuisine === c ? null : c })}
                scroll={false}
                aria-current={filters.cuisine === c ? "true" : undefined}
                className={`${chip} ${filters.cuisine === c ? on : off}`}
              >
                {tx(`cuisine.${c}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <nav aria-label={t("price")} className="flex items-center gap-3">
        <span className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{t("price")}</span>
        <ul className="flex rounded-full border border-hairline bg-surface p-0.5">
          {PRICE_LEVELS.map((level) => {
            const active = filters.price === level;
            return (
              <li key={level}>
                <Link
                  href={href({ price: active ? null : level })}
                  scroll={false}
                  aria-current={active ? "true" : undefined}
                  aria-label={`${t("price")}: ${t("priceUpTo", { level: tx(`price.${level}`) })}`}
                  title={tx(`price.${level}`)}
                  className={`flex h-9 min-w-11 items-center justify-center rounded-full px-2 text-[13px] font-semibold tracking-wider transition-colors ${
                    active ? "bg-gold-deep text-white" : "text-muted hover:bg-gold-soft hover:text-gold-deep"
                  }`}
                >
                  {"$".repeat(level)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
