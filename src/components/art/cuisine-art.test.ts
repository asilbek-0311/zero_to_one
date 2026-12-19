import { describe, expect, it } from "vitest";
import { CUISINES } from "@/lib/restaurants/presentation";
import { ALL_CUISINES_ART, branchIndexOf, cuisineArt, restaurantArt } from "./cuisine-art";

describe("cuisine art", () => {
  it("has its own dish for every cuisine", () => {
    const dishes = CUISINES.map((c) => cuisineArt(c).object);
    expect(new Set(dishes).size).toBe(CUISINES.length);
    expect(dishes).not.toContain(ALL_CUISINES_ART.object);
  });

  it("falls back to the covered dish for unknown cuisines", () => {
    expect(cuisineArt("martian")).toBe(ALL_CUISINES_ART);
    expect(restaurantArt([])).toBe(ALL_CUISINES_ART);
    expect(restaurantArt(["martian"])).toBe(ALL_CUISINES_ART);
  });

  it("shows the main cuisine first, then the next one for sibling branches", () => {
    expect(restaurantArt(["grill", "uzbek"])).toBe(cuisineArt("grill"));
    expect(restaurantArt(["grill", "uzbek"], 1)).toBe(cuisineArt("uzbek"));
    expect(restaurantArt(["grill", "uzbek"], 2)).toBe(cuisineArt("grill"));
    expect(restaurantArt(["uzbek"], 3)).toBe(cuisineArt("uzbek"));
  });

  it("orders branches by name", () => {
    expect(branchIndexOf("Bistro Mirobod", ["Bistro Shayxontohur"])).toBe(0);
    expect(branchIndexOf("Bistro Shayxontohur", ["Bistro Mirobod"])).toBe(1);
    expect(branchIndexOf("Alone", [])).toBe(0);
  });
});
