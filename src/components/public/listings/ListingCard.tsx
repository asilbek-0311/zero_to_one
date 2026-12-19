import { MapPin } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { ArtTile } from "@/components/art/ArtTile";
import { restaurantArt } from "@/components/art/cuisine-art";
import type { PublicListing } from "@/lib/listings/types";
import { PhoneButton } from "./PhoneButton";

/** Yandex Maps: what people in Tashkent have on their phones. */
const mapUrl = ({ lat, lon }: PublicListing) => `https://yandex.uz/maps/?ll=${lon}%2C${lat}&pt=${lon}%2C${lat}&z=17`;

const link = "relative inline-flex min-h-8 items-center rounded-sm text-sm leading-snug font-medium text-olive underline-offset-4 hover:underline";

/** One place by phone. Lighter than a bookable card: the picture is small and the button is the point. */
export async function ListingCard({ listing }: { listing: PublicListing }) {
  const t = await getTranslations("Listings");
  const tx = await getTranslations("Taxonomy");
  const { name, address, hours, instagram } = listing;
  const about = [...listing.cuisines.slice(0, 2).map((c) => tx(`cuisine.${c}` as never)), tx(`district.${listing.district}` as never)].join(", ");

  return (
    <article aria-labelledby={`l-${listing.id}`} className="flex h-full flex-col justify-between gap-4 rounded-lg bg-surface p-3">
      <div className="flex gap-4">
        <ArtTile art={restaurantArt(listing.cuisines)} sizes="96px" small className="size-24 shrink-0 rounded-[22px]" objectClassName="w-[86%]" />
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1 py-1 pr-1">
          <h3 id={`l-${listing.id}`} className="line-clamp-2 text-[17px] leading-tight font-bold tracking-[-0.015em] break-words">
            {name}
          </h3>
          <p className="text-sm leading-snug text-muted">{about}</p>
          {hours && <p className="text-sm leading-snug text-ink-2 tabular">{hours === "24/7" ? t("always") : t("daily", { hours })}</p>}
          <p className="flex flex-wrap gap-x-4">
            <a href={mapUrl(listing)} target="_blank" rel="noopener noreferrer" aria-label={address ? t("map", { address }) : undefined} className={`${link} gap-1`}>
              <MapPin aria-hidden size={15} strokeWidth={2.2} className="shrink-0" />
              <span className="line-clamp-2">{address ?? t("onMap")}</span>
            </a>
            {instagram && (
              <a href={`https://www.instagram.com/${instagram}/`} target="_blank" rel="noopener noreferrer" className={link}>
                Instagram
              </a>
            )}
          </p>
        </div>
      </div>
      <PhoneButton id={listing.id} name={name} />
    </article>
  );
}
