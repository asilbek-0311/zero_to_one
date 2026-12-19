import { describe, expect, it } from "vitest";
import uz from "../../../messages/uz.json";
import { CUISINES } from "@/lib/restaurants/presentation";
import { LISTINGS, searchKey, searchListings, toPublic } from "./data";
import { cleanSource, isRobot, visitorMark } from "./track";

const none = () => [];

describe("the list", () => {
  it("is ready for people to see", () => {
    expect(LISTINGS.length).toBeGreaterThan(400);
    expect(new Set(LISTINGS.map((l) => l.id)).size).toBe(LISTINGS.length);
    for (const l of LISTINGS) {
      expect(l.phone, l.name).toMatch(/^\+998\d{9}$/);
      expect(l.name, l.id).not.toMatch(/_|\s{2}|^\s|\s$/);
      expect(Object.keys(uz.Taxonomy.district), l.name).toContain(l.district);
      for (const c of l.cuisines) expect(CUISINES as readonly string[], l.name).toContain(c);
      // Tashkent
      expect(Math.abs(l.lat - 41.3), l.name).toBeLessThan(0.25);
      expect(Math.abs(l.lon - 69.28), l.name).toBeLessThan(0.3);
    }
  });

  it("does not put two branches of a chain next to each other at the top", () => {
    const top = LISTINGS.slice(0, 60).map((l) => l.name);
    expect(new Set(top).size).toBe(top.length);
  });

  it("never sends the phone with the list", () => {
    const leaks = LISTINGS.map(toPublic).filter((l) => "phone" in l || /\+?998[\s-]?\d{2}|\d{7}/.test(`${l.name} ${l.address ?? ""} ${l.instagram ?? ""}`));
    expect(leaks.map((l) => l.name)).toEqual([]);
  });
});

describe("searchListings", () => {
  it("finds other spellings and combines words", () => {
    expect(searchListings({ q: "райхон", cuisine: null }, none).some((l) => l.name.includes("Rayhon"))).toBe(true);
    const found = searchListings({ q: "yaponamama chilonzor", cuisine: null }, (l) => [l.district]);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((l) => l.district === "chilonzor")).toBe(true);
  });

  it("reads both alphabets and everyday food words", () => {
    expect(searchKey("Суши")).toBe(searchKey("sushi"));
    expect(searchKey("Қо'қон")).toBe(searchKey("Qo'qon"));
    expect(searchKey("Köşebaşı")).toBe("kosebasi");
    expect(searchKey("Йўл")).toBe(searchKey("Yo'l"));
    const names = (q: string) => searchListings({ q, cuisine: null }, none).map((l) => l.name);
    expect(names("суши")).toContain("Sushi Time");
    expect(names("японамама")).toContain("Yaponamama");
    expect(names("корейская").length).toBeGreaterThan(5);
    expect(names("стейк").length).toBeGreaterThan(5);
  });

  it("filters by cuisine and returns everything without filters", () => {
    expect(searchListings({ q: "", cuisine: "asian" }, none).every((l) => l.cuisines.includes("asian"))).toBe(true);
    expect(searchListings({ q: " ", cuisine: null }, none)).toHaveLength(LISTINGS.length);
    expect(searchListings({ q: "zzzz", cuisine: null }, none)).toHaveLength(0);
  });
});

describe("counting people", () => {
  const client = { ip: "203.0.113.7", userAgent: "Mozilla/5.0 (iPhone) Instagram", language: "ru" };

  it("gives one mark per person and day, and nothing readable", () => {
    const mark = visitorMark("secret", "2026-12-20", client);
    expect(visitorMark("secret", "2026-12-20", { ...client })).toBe(mark);
    expect(visitorMark("secret", "2026-12-21", client)).not.toBe(mark);
    expect(visitorMark("secret", "2026-12-20", { ...client, userAgent: "Android" })).not.toBe(mark);
    expect(visitorMark("other", "2026-12-20", client)).not.toBe(mark);
    expect(mark).toMatch(/^[0-9a-f]{32}$/);
  });

  it("knows robots from phones", () => {
    for (const ua of [null, "", "Googlebot/2.1", "TelegramBot (like TwitterBot)", "facebookexternalhit/1.1", "curl/8.0"]) expect(isRobot(ua)).toBe(true);
    expect(isRobot(client.userAgent)).toBe(false);
  });

  it("accepts only short campaign labels", () => {
    expect(cleanSource(" Instagram ")).toBe("instagram");
    for (const bad of ["", "a b", "<script>", "a".repeat(33), 5, undefined]) expect(cleanSource(bad)).toBeNull();
  });
});
