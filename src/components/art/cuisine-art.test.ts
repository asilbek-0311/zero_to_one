import { describe, expect, it } from "vitest";
import { CUISINES } from "@/lib/restaurants/presentation";
import { ALL_CUISINES_ART, branchIndexOf, cuisineArt, restaurantArt } from "./cuisine-art";

const key = (a: { object: string; tone: string; shape: string }) => `${a.object}/${a.tone}/${a.shape}`;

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

  it("varies look per place with a seed, stable for the same place", () => {
    const slugs = Array.from({ length: 40 }, (_, i) => `uzbek-place-${i}`);
    const looks = new Set(slugs.map((s) => key(restaurantArt(["uzbek"], 0, s))));
    expect(looks.size).toBeGreaterThan(8);
    expect(restaurantArt(["uzbek"], 0, "afsona")).toEqual(restaurantArt(["uzbek"], 0, "afsona"));
  });

  it("keeps the dish inside the cuisine with a seed", () => {
    for (let i = 0; i < 20; i++) {
      expect(["sushi"]).toContain(restaurantArt(["asian"], 0, `s${i}`).object);
      expect(["plov", "shashlik", "teapot"]).toContain(restaurantArt(["uzbek"], 0, `s${i}`).object);
    }
  });

  it("varies places of unknown cuisine with neutral objects, never a dish", () => {
    const looks = Array.from({ length: 30 }, (_, i) => restaurantArt([], 0, `cafe-${i}`));
    expect(new Set(looks.map(key)).size).toBeGreaterThan(6);
    for (const art of looks) expect(["cloche", "plate", "teapot", "table"]).toContain(art.object);
  });
});
