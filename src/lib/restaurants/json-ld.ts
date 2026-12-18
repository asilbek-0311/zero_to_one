import { WEEKDAYS, type OpeningHours, type Weekday } from "@/lib/hours";
import { clampPriceLevel } from "./presentation";

const SCHEMA_DAY: Readonly<Record<Weekday, string>> = {
  mon: "https://schema.org/Monday",
  tue: "https://schema.org/Tuesday",
  wed: "https://schema.org/Wednesday",
  thu: "https://schema.org/Thursday",
  fri: "https://schema.org/Friday",
  sat: "https://schema.org/Saturday",
  sun: "https://schema.org/Sunday",
};

export interface RestaurantJsonLdInput {
  name: string;
  url: string;
  description?: string;
  address?: string;
  city: string;
  district?: string | null;
  phone?: string | null;
  lat?: number | null;
  lng?: number | null;
  cuisines: string[];
  priceLevel?: number | null;
  hours: OpeningHours;
  image?: string | null;
  menuUrl?: string | null;
}

/** schema.org `Restaurant` (SPEC 9). Opening hours grouped per weekday interval. */
export function restaurantJsonLd(input: RestaurantJsonLdInput): Record<string, unknown> {
  const price = clampPriceLevel(input.priceLevel);
  const openingHoursSpecification = WEEKDAYS.flatMap((day) =>
    (input.hours[day] ?? []).map((interval) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: SCHEMA_DAY[day],
      opens: interval.open,
      closes: interval.close,
    })),
  );

  return {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: input.name,
    url: input.url,
    ...(input.description ? { description: input.description } : {}),
    ...(input.image ? { image: input.image } : {}),
    ...(input.phone ? { telephone: input.phone } : {}),
    address: {
      "@type": "PostalAddress",
      ...(input.address ? { streetAddress: input.address } : {}),
      addressLocality: input.city,
      ...(input.district ? { addressRegion: input.district } : {}),
      addressCountry: "UZ",
    },
    ...(input.lat != null && input.lng != null
      ? { geo: { "@type": "GeoCoordinates", latitude: input.lat, longitude: input.lng } }
      : {}),
    ...(input.cuisines.length ? { servesCuisine: input.cuisines } : {}),
    ...(price ? { priceRange: "$".repeat(price) } : {}),
    ...(input.menuUrl ? { hasMenu: input.menuUrl } : {}),
    ...(openingHoursSpecification.length ? { openingHoursSpecification } : {}),
    acceptsReservations: true,
  };
}
