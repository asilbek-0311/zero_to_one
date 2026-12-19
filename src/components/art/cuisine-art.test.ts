import { describe, expect, it } from "vitest";
import { CUISINES } from "@/lib/restaurants/presentation";
import { ALL_CUISINES_ART, cuisineArt, restaurantArt } from "./cuisine-art";

describe("cuisine art", () => {
  it("has its own dish for every cuisine", () => {
    const dishes = CUISINES.map((c) => cuisineArt(c).object);
    expect(new Set(dishes).size).toBe(CUISINES.length);
    expect(dishes).not.toContain(ALL_CUISINES_ART.object);
  });

  it("falls back to the covered dish for unknown cuisines", () => {
    expect(cuisineArt("martian")).toBe(ALL_CUISINES_ART);
    expect(restaurantArt([], "x")).toBe(ALL_CUISINES_ART);
    expect(restaurantArt(["martian"], "x")).toBe(ALL_CUISINES_ART);
  });

  it("always gives a branch the same dish, from its own cuisines", () => {
    const art = restaurantArt(["uzbek", "grill"], "some-branch");
    expect(restaurantArt(["uzbek", "grill"], "some-branch")).toBe(art);
    expect([cuisineArt("uzbek"), cuisineArt("grill")]).toContain(art);
  });
});
