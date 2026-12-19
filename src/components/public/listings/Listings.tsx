import { getTranslations } from "next-intl/server";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";
import { DATA_CREDIT, toPublic } from "@/lib/listings/data";
import type { Listing } from "@/lib/listings/types";
import { discoveryQuery, LISTINGS_STEP, type DiscoveryFilters } from "@/lib/restaurants/params";
import { ListingCard } from "./ListingCard";

interface ListingsProps {
  listings: readonly Listing[];
  shown: number;
  filters: DiscoveryFilters;
  basePath: string;
}

/** Real restaurants that cannot be booked online yet: name, place, and a button that shows the phone. */
export async function Listings({ listings, shown, filters, basePath }: ListingsProps) {
  const t = await getTranslations("Listings");
  const left = listings.length - shown;
  return (
    <section aria-labelledby="listings-title" className="mt-16 flex flex-col gap-5 md:mt-24 md:gap-7">
      <div className="flex flex-col gap-1.5">
        <h2 id="listings-title" className="type-h1">
          {t("title")}
        </h2>
        <p className="text-[15px] text-muted">{t("summary", { count: listings.length })}</p>
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
        {listings.slice(0, shown).map((listing) => (
          <li key={listing.id}>
            <ListingCard listing={toPublic(listing)} />
          </li>
        ))}
      </ul>

      {left > 0 && (
        <Link
          href={{ pathname: basePath, query: { ...discoveryQuery(filters), show: String(shown + LISTINGS_STEP) } }}
          scroll={false}
          className={`${BTN.primary} self-center px-9`}
        >
          {t("more", { count: Math.min(left, LISTINGS_STEP) })}
        </Link>
      )}

      <p className="text-sm leading-relaxed text-muted">
        {t("credit")}{" "}
        <a href={DATA_CREDIT.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-ink">
          {DATA_CREDIT.text}
        </a>
      </p>
    </section>
  );
}
