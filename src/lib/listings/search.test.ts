import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { prepareListings, type SourcePlace } from "@/db/seed/listings";
import { searchKey, searchListings, searchTextOf } from "./search";

const places = prepareListings(JSON.parse(readFileSync("data/tashkent_restaurants.json", "utf8")) as SourcePlace[])
  .filter((row) => row.isVisible)
  .map((row) => ({
    id: row.id,
    name: row.name,
    district: row.district,
    address: row.address ?? null,
    lat: row.lat,
    lon: row.lon,
    cuisines: row.cuisines ?? [],
    hours: row.hours ?? null,
    instagram: row.instagram ?? null,
    searchText: searchTextOf({ name: row.name, aliases: row.aliases ?? [], district: row.district, address: row.address ?? null, tags: row.tags ?? [] }),
  }));

const find = (q: string, cuisine: string | null = null) => searchListings(places, { q, cuisine }, () => []);
const names = (q: string) => find(q).map((l) => l.name);

describe("searchListings", () => {
  it("finds other spellings and combines words", () => {
    expect(names("райхон").some((name) => name.includes("Rayhon"))).toBe(true);
    const found = find("yaponamama chilonzor");
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((l) => l.district === "chilonzor")).toBe(true);
  });

  it("reads both alphabets and everyday food words", () => {
    expect(searchKey("Суши")).toBe(searchKey("sushi"));
    expect(searchKey("Қо'қон")).toBe(searchKey("Qo'qon"));
    expect(searchKey("Köşebaşı")).toBe("kosebasi");
    expect(searchKey("Йўл")).toBe(searchKey("Yo'l"));
    expect(names("суши")).toContain("Sushi Time");
    expect(names("японамама")).toContain("Yaponamama");
    expect(names("корейская").length).toBeGreaterThan(5);
    expect(names("стейк").length).toBeGreaterThan(5);
  });

  it("filters by cuisine and returns everything without filters", () => {
    expect(find("", "asian").every((l) => l.cuisines.includes("asian"))).toBe(true);
    expect(find(" ")).toHaveLength(places.length);
    expect(find("zzzz")).toHaveLength(0);
  });
});
