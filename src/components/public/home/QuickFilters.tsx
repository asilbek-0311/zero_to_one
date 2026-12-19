import { BadgeCheck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { discoveryQuery, type DiscoveryFilters } from "@/lib/restaurants/params";
import { PILL } from "../../ui/styles";
import { NearMeButton } from "./NearMeButton";

interface QuickFiltersProps {
  filters: DiscoveryFilters;
  /** Near me is really on: the switch is set and the browser gave a position. */
  nearActive: boolean;
  /** Show the partners chip only when there are partners to show. */
  hasPartners: boolean;
  basePath?: string;
}

/** One-tap chips above the list, like the "nearby" and "top" chips of food apps. */
export async function QuickFilters({ filters, nearActive, hasPartners, basePath = "/" }: QuickFiltersProps) {
  const t = await getTranslations("Home");
  return (
    <nav aria-label={t("quickFilters")} className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 py-1 md:-mx-8 md:px-8">
      <NearMeButton
        active={nearActive}
        basePath={basePath}
        query={discoveryQuery({ ...filters, near: false })}
        labels={{
          nearMe: t("nearMe"),
          locating: t("locating"),
          denied: t("locationDenied"),
        }}
      />
      {hasPartners && (
        <Link
          href={{
            pathname: basePath,
            query: discoveryQuery({ ...filters, partner: !filters.partner }),
          }}
          scroll={false}
          aria-current={filters.partner ? "true" : undefined}
          className={`${PILL.base} ${filters.partner ? PILL.on : PILL.off} active:scale-[0.97]`}
        >
          <BadgeCheck aria-hidden size={18} strokeWidth={2.2} />
          {t("partnersOnly")}
        </Link>
      )}
    </nav>
  );
}
