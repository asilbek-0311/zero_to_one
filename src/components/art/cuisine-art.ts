import type { ObjectName } from "./objects";
import type { ShapeName } from "./shapes";

export type ArtTone = "orchid" | "blue" | "teal" | "violet" | "plum";

export interface ArtSpec {
  object: ObjectName;
  tone: ArtTone;
  shape: ShapeName;
}

/** Tile background, and the colour of the flat shape on it. */
export const TONE_CLASS: Record<ArtTone, { tile: string; shape: string }> = {
  orchid: { tile: "bg-art-orchid", shape: "text-art-orchid-2" },
  blue: { tile: "bg-art-blue", shape: "text-art-blue-2" },
  teal: { tile: "bg-art-teal", shape: "text-art-teal-2" },
  violet: { tile: "bg-art-violet", shape: "text-art-violet-2" },
  plum: { tile: "bg-plum", shape: "text-plum-hi" },
};

/** One dish per cuisine key (see CUISINES in src/lib/restaurants/presentation.ts). */
const CUISINE_ART: Record<string, ArtSpec> = {
  uzbek: { object: "plov", tone: "teal", shape: "circle" },
  "central-asian": { object: "teapot", tone: "orchid", shape: "star" },
  caucasian: { object: "khinkali", tone: "blue", shape: "clover" },
  grill: { object: "shashlik", tone: "orchid", shape: "pentagon" },
  european: { object: "pasta", tone: "violet", shape: "star" },
  russian: { object: "borscht", tone: "teal", shape: "clover" },
  bakery: { object: "croissant", tone: "blue", shape: "circle" },
};

export const ALL_CUISINES_ART: ArtSpec = { object: "cloche", tone: "plum", shape: "clover" };

export function cuisineArt(cuisine: string): ArtSpec {
  return CUISINE_ART[cuisine] ?? ALL_CUISINES_ART;
}

/**
 * The dish that stands in for a restaurant without photos: its main (first)
 * cuisine. Further branches of the same restaurant take the next cuisine, so
 * neighbours in a list do not look identical. `branchIndex` is the branch's
 * place among its siblings sorted by name.
 */
export function restaurantArt(cuisines: readonly string[], branchIndex = 0): ArtSpec {
  const known = cuisines.filter((c) => c in CUISINE_ART);
  if (known.length === 0) return ALL_CUISINES_ART;
  return cuisineArt(known[branchIndex % known.length]);
}

/** Place of a branch among the restaurant's branches, by name. */
export function branchIndexOf(name: string, siblingNames: readonly string[]): number {
  return siblingNames.filter((other) => other < name).length;
}
