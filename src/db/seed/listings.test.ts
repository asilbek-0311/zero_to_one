import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import uz from "../../../messages/uz.json";
import { CUISINES } from "@/lib/restaurants/presentation";
import { prepareListings, type SourcePlace } from "./listings";

const source = JSON.parse(readFileSync("data/tashkent_restaurants.json", "utf8")) as SourcePlace[];
const rows = prepareListings(source);
const visible = rows.filter((row) => row.isVisible);

describe("prepareListings", () => {
  it("keeps every place, each once and in its own position", () => {
    expect(rows).toHaveLength(source.length);
    expect(new Set(rows.map((r) => r.id)).size).toBe(source.length);
    expect(rows.map((r) => r.position)).toEqual(rows.map((_, i) => i + 1));
    for (const row of rows) expect(Object.keys(uz.Taxonomy.district), row.name).toContain(row.district);
  });

  it("shows guests only places that are ready for them", () => {
    expect(visible.length).toBeGreaterThan(400);
    for (const row of visible) {
      expect(row.phone, row.name).toMatch(/^\+998\d{9}$/);
      expect(["strong", "medium"], row.name).toContain(row.phoneReliability);
      expect(row.name, row.id).not.toMatch(/_|\s{2}|^\s|\s$/);
      for (const c of row.cuisines ?? []) expect(CUISINES as readonly string[], row.name).toContain(c);
      // Tashkent
      expect(Math.abs(row.lat - 41.3), row.name).toBeLessThan(0.25);
      expect(Math.abs(row.lon - 69.28), row.name).toBeLessThan(0.3);
    }
  });

  it("leaves no phone number in the text guests see", () => {
    const leaks = visible.filter((r) => /\+?998[\s-]?\d{2}|\d{7}/.test(`${r.name} ${r.address ?? ""} ${r.instagram ?? ""}`));
    expect(leaks.map((r) => r.name)).toEqual([]);
  });

  it("does not put two branches of a chain next to each other at the top", () => {
    const top = visible.slice(0, 60).map((r) => r.name);
    expect(new Set(top).size).toBe(top.length);
  });

  it("hides a restaurant once it is a partner", () => {
    const [first] = visible;
    const changed = prepareListings(source.map((r) => (r.id === first.id ? { ...r, partner: true } : r)));
    expect(changed.find((r) => r.id === first.id)?.isVisible).toBe(false);
  });
});
