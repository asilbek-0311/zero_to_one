import { toMinutes, type OpeningHours } from "@/lib/hours";

/**
 * "Moods": one-tap reasons to go out (date night, with family, live music).
 * Each one is backed by data the place really has: occasions and features a
 * restaurant set in /admin or /platform, or real opening hours for "open
 * late". A mood is shown only when enough places have it, so a chip never
 * leads to an empty list.
 */
export const MOODS = ["date-night", "family", "friends", "business", "live-music", "terrace", "hookah", "open-late"] as const;
export type Mood = (typeof MOODS)[number];

/** Fewest places a mood needs before its chip appears. */
export const MOOD_MIN_PLACES = 3;

export interface MoodCard {
  features: string[];
  occasions: string[];
  hours: OpeningHours;
  hoursKnown: boolean;
}

/** Any day that runs past midnight (`close <= open`, e.g. 18:00–02:00 or 12:00–00:00). */
export function closesLate(hours: OpeningHours): boolean {
  return Object.values(hours).some((intervals) => (intervals ?? []).some(({ open, close }) => toMinutes(close) <= toMinutes(open)));
}

const hasAny = (values: readonly string[], wanted: readonly string[]): boolean => wanted.some((w) => values.includes(w));

export function matchesMood(card: MoodCard, mood: Mood): boolean {
  switch (mood) {
    case "date-night":
      return hasAny(card.occasions, ["date-night", "anniversary"]);
    case "family":
      return card.occasions.includes("family") || card.features.includes("kids-room");
    case "friends":
      return hasAny(card.occasions, ["friends", "birthday"]);
    case "business":
      return card.occasions.includes("business");
    case "terrace":
      return hasAny(card.features, ["terrace", "rooftop"]);
    case "live-music":
    case "hookah":
      return card.features.includes(mood);
    case "open-late":
      return card.features.includes("open-late") || (card.hoursKnown && closesLate(card.hours));
  }
}

export interface MoodCount {
  mood: Mood;
  count: number;
}

/** Moods with at least `min` places, in the fixed MOODS order. */
export function availableMoods(cards: readonly MoodCard[], min: number = MOOD_MIN_PLACES): MoodCount[] {
  return MOODS.map((mood) => ({ mood, count: cards.filter((card) => matchesMood(card, mood)).length })).filter(({ count }) => count >= min);
}

/** Label key in the "Taxonomy" messages. */
export function moodLabelKey(mood: Mood): string {
  const occasionMoods: readonly Mood[] = ["date-night", "family", "friends", "business"];
  return occasionMoods.includes(mood) ? `occasion.${mood}` : `feature.${mood}`;
}
