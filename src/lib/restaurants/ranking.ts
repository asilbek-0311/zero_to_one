import { distanceKm, type LatLng } from "./geo";

/** The fields ordering needs; `BranchCard` (with coordinates) satisfies it. */
export interface RankableCard {
  id: string;
  bookingVia: "restaurant" | "joyband";
  coverUrl: string | null;
  lat: number | null;
  lng: number | null;
}

const isPartner = (card: RankableCard): boolean => card.bookingVia === "restaurant";

/** Distance from the guest, or null without coordinates on either side. */
export function cardDistance(card: RankableCard, origin: LatLng | null): number | null {
  if (!origin || card.lat === null || card.lng === null) return null;
  return distanceKm(origin, { lat: card.lat, lng: card.lng });
}

/**
 * Order before paging. Near me: by distance, places without coordinates last.
 * Otherwise: direct partners (instant confirmation), then places with a real
 * photo, then everything else in the order it came in. Free tables first is
 * applied later, on the visible page (SPEC 5.2). Returns a new array.
 */
export function orderCards<T extends RankableCard>(cards: readonly T[], origin: LatLng | null): T[] {
  if (origin) {
    const withDistance = cards.map((card) => ({ card, km: cardDistance(card, origin) }));
    return withDistance
      .toSorted((a, b) => (a.km ?? Number.POSITIVE_INFINITY) - (b.km ?? Number.POSITIVE_INFINITY))
      .map(({ card }) => card);
  }
  const rank = (card: T): number => (isPartner(card) ? 0 : card.coverUrl ? 1 : 2);
  return cards.toSorted((a, b) => rank(a) - rank(b));
}

/**
 * Featured shelf: only places with a real photo (a big card with a 3D
 * placeholder looks cheap), partners first. Returns a new array.
 */
export function pickFeatured<T extends RankableCard>(cards: readonly T[], limit: number): T[] {
  const withPhotos = cards.filter((card) => card.coverUrl);
  return [...withPhotos.filter(isPartner), ...withPhotos.filter((card) => !isPartner(card))].slice(0, limit);
}
