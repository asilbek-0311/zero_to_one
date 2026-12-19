import { describe, expect, it } from "vitest";
import { pickNearSlots } from "./slots-loader";
import {
  clampPriceLevel,
  formatRating,
  formatUzs,
  localizePerk,
  matchesQuery,
  monogram,
  pickLocalized,
  toneFor,
} from "./presentation";

describe("presentation helpers", () => {
  it("formats UZS with non-breaking spaces between thousands", () => {
    expect(formatUzs(250000)).toBe("250\u00a0000");
    expect(formatUzs(1_250_000)).toBe("1\u00a0250\u00a0000");
    expect(formatUzs(900)).toBe("900");
  });

  it("writes ratings with a decimal comma", () => {
    expect(formatRating("4.5")).toBe("4,5");
    expect(formatRating("5")).toBe("5");
  });

  it("gives a stable tone per key", () => {
    expect(toneFor("bahor-bistro")).toBe(toneFor("bahor-bistro"));
    expect(toneFor("x")).toMatch(/^bg-/);
  });

  it("builds monograms", () => {
    expect(monogram(" oltin")).toBe("O");
    expect(monogram("")).toBe("J");
  });

  it("clamps price levels", () => {
    expect(clampPriceLevel(null)).toBeNull();
    expect(clampPriceLevel(7)).toBe(4);
    expect(clampPriceLevel(2)).toBe(2);
  });

  it("picks localized text with fallbacks", () => {
    expect(pickLocalized({ uz: "Salom", ru: "Привет" }, "uz")).toBe("Salom");
    expect(pickLocalized({ uz: "Salom", ru: "Привет" }, "ru")).toBe("Привет");
    expect(pickLocalized({ uz: "Salom", ru: "Привет", en: " " }, "en")).toBe("Привет");
    expect(pickLocalized({ uz: null, ru: "" }, "uz")).toBe("");
  });

  it("picks per-locale perks and still splits legacy bilingual strings", () => {
    const perk = { uz: "Bolalar menyusi", ru: "Детское меню", en: "Kids' menu" };
    expect(localizePerk(perk, "uz")).toBe("Bolalar menyusi");
    expect(localizePerk(perk, "ru")).toBe("Детское меню");
    expect(localizePerk(perk, "en")).toBe("Kids' menu");
    expect(localizePerk({ uz: "Tort", ru: "Торт" }, "en")).toBe("Торт");
    expect(localizePerk("Bolalar menyusi / Детское меню", "uz")).toBe("Bolalar menyusi");
    expect(localizePerk("Bolalar menyusi / Детское меню", "ru")).toBe("Детское меню");
    expect(localizePerk("Dessert with a candle", "ru")).toBe("Dessert with a candle");
  });

  it("returns an empty string for null, missing or malformed perks", () => {
    expect(localizePerk(null, "uz")).toBe("");
    expect(localizePerk(undefined, "ru")).toBe("");
    expect(localizePerk(42 as unknown as string, "ru")).toBe("");
  });

  it("matches search queries across fields, folding Uzbek apostrophes", () => {
    expect(matchesQuery(["Oltin Dasturxon", "Mirzo Ulug'bek"], "ulug‘bek")).toBe(true);
    expect(matchesQuery(["Bahor Bistro", null], "BISTRO")).toBe(true);
    expect(matchesQuery(["Bahor Bistro"], "plov")).toBe(false);
    expect(matchesQuery(["anything"], "  ")).toBe(true);
  });
});

describe("pickNearSlots", () => {
  const times = ["18:00", "18:30", "19:00", "19:30", "20:00", "20:30"];

  it("takes the first slots without a target time", () => {
    expect(pickNearSlots(times, null)).toEqual(["18:00", "18:30", "19:00"]);
  });

  it("prefers slots at or after the target", () => {
    expect(pickNearSlots(times, "19:00")).toEqual(["19:00", "19:30", "20:00"]);
  });

  it("fills with the latest earlier slots near the end of the day", () => {
    expect(pickNearSlots(times, "20:15")).toEqual(["19:30", "20:00", "20:30"]);
    expect(pickNearSlots(times, "23:00")).toEqual(["19:30", "20:00", "20:30"]);
  });

  it("handles few slots", () => {
    expect(pickNearSlots(["12:00"], "20:00")).toEqual(["12:00"]);
    expect(pickNearSlots([], "20:00")).toEqual([]);
  });
});
