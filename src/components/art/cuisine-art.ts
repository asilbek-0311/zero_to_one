import type { ObjectName } from "./objects";
import type { ShapeName } from "./shapes";

export type ArtTone = "lime" | "wood" | "teal" | "sage" | "coal";

export interface ArtSpec {
  object: ObjectName;
  tone: ArtTone;
  shape: ShapeName;
}

/** Tile background, and the colour of the flat shape on it. */
export const TONE_CLASS: Record<ArtTone, { tile: string; shape: string }> = {
  lime: { tile: "bg-art-lime", shape: "text-art-lime-2" },
  wood: { tile: "bg-art-wood", shape: "text-art-wood-2" },
  teal: { tile: "bg-art-teal", shape: "text-art-teal-2" },
  sage: { tile: "bg-art-sage", shape: "text-art-sage-2" },
  coal: { tile: "bg-coal", shape: "text-coal-hi" },
};

/** One dish per cuisine key (see CUISINES in src/lib/restaurants/presentation.ts). */
const CUISINE_ART: Record<string, ArtSpec> = {
  uzbek: { object: "plov", tone: "teal", shape: "circle" },
  "central-asian": { object: "teapot", tone: "lime", shape: "star" },
  asian: { object: "sushi", tone: "sage", shape: "pentagon" },
  turkish: { object: "simit", tone: "teal", shape: "clover" },
  caucasian: { object: "khinkali", tone: "wood", shape: "clover" },
  grill: { object: "shashlik", tone: "lime", shape: "pentagon" },
  european: { object: "pasta", tone: "sage", shape: "star" },
  russian: { object: "borscht", tone: "wood", shape: "clover" },
  bakery: { object: "croissant", tone: "teal", shape: "circle" },
};

/**
 * Other dishes that honestly belong to a cuisine. Most places in Tashkent are
 * Uzbek, so a list of them should not be a wall of identical plov.
 */
const CUISINE_ALTERNATES: Partial<Record<string, readonly ObjectName[]>> = {
  uzbek: ["plov", "shashlik", "teapot"],
  "central-asian": ["teapot", "plov"],
  caucasian: ["khinkali", "shashlik"],
  european: ["pasta", "croissant"],
};

/** For places whose cuisine we do not know: neutral table things, never a specific dish. */
const GENERIC_OBJECTS: readonly ObjectName[] = ["cloche", "plate", "teapot", "table"];

const TONES: readonly ArtTone[] = ["teal", "lime", "sage", "wood"];
const SHAPES: readonly ShapeName[] = ["circle", "star", "pentagon", "clover"];

/** Small stable string hash (FNV-1a), so a place always gets the same look. */
export function seedOf(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export const ALL_CUISINES_ART: ArtSpec = { object: "cloche", tone: "coal", shape: "clover" };

export function cuisineArt(cuisine: string): ArtSpec {
  return CUISINE_ART[cuisine] ?? ALL_CUISINES_ART;
}

/**
 * The dish that stands in for a restaurant without photos: its main (first)
 * cuisine. Further branches of the same restaurant take the next cuisine, so
 * neighbours in a list do not look identical. `branchIndex` is the branch's
 * place among its siblings sorted by name.
 */
export function restaurantArt(cuisines: readonly string[], branchIndex = 0, seed?: string): ArtSpec {
  const known = cuisines.filter((c) => c in CUISINE_ART);
  if (known.length === 0 && seed === undefined) return ALL_CUISINES_ART;
  const cuisine = known.length > 0 ? known[branchIndex % known.length] : null;
  const base = cuisine ? cuisineArt(cuisine) : ALL_CUISINES_ART;
  if (seed === undefined) return base;
  // A seed (the branch slug) varies the dish within the cuisine, the tile and the shape.
  const n = seedOf(seed);
  const dishes = cuisine ? (CUISINE_ALTERNATES[cuisine] ?? [base.object]) : GENERIC_OBJECTS;
  return {
    object: dishes[n % dishes.length],
    tone: TONES[(n >>> 4) % TONES.length],
    shape: SHAPES[(n >>> 8) % SHAPES.length],
  };
}

/** Place of a branch among the restaurant's branches, by name. */
export function branchIndexOf(name: string, siblingNames: readonly string[]): number {
  return siblingNames.filter((other) => other < name).length;
}
