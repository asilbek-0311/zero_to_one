import { describe, expect, it } from "vitest";
import { allocateSlug, DEFAULT_CONCIERGE_HOURS, planPromotedPlace, resolveListingHours } from "./promote";

describe("allocateSlug", () => {
  it("transliterates Cyrillic and Uzbek names into clean URL slugs", () => {
    const taken = new Set<string>();
    expect(allocateSlug("Райхон Миллий Таомлар", "chilonzor", taken)).toBe("rayhon-milliy-taomlar");
    expect(allocateSlug("Qo'qon Osh", "mirobod", taken)).toBe("kokon-osh");
  });

  it("disambiguates duplicates with district and numeric suffix", () => {
    const taken = new Set<string>();
    expect(allocateSlug("Rayhon", "mirobod", taken)).toBe("rayhon");
    expect(allocateSlug("Rayhon", "chilonzor", taken)).toBe("rayhon-chilonzor");
    expect(allocateSlug("Rayhon", "chilonzor", taken)).toBe("rayhon-2");
  });
});

describe("resolveListingHours", () => {
  it("marks known hours when OSM or simplified hours parse", () => {
    const res = resolveListingHours("Mo-Su 11:00-23:00", null);
    expect(res.hoursKnown).toBe(true);
    expect(res.hours.mon).toEqual([{ open: "11:00", close: "23:00" }]);
  });

  it("falls back to default hours with hoursKnown=false when unreadable", () => {
    const res = resolveListingHours(null, null);
    expect(res.hoursKnown).toBe(false);
    expect(res.hours).toEqual(DEFAULT_CONCIERGE_HOURS);
  });
});

describe("planPromotedPlace", () => {
  it("builds a complete concierge branch plan from a listing row", () => {
    const plan = planPromotedPlace(
      {
        id: "osm:123",
        name: "Плов Центр",
        phone: "+998712000000",
        district: "yunusobod",
        address: "Iftixor 1",
        lat: 41.34,
        lon: 69.28,
        cuisines: ["uzbek"],
        hours: "10:00–22:00",
        openingHours: null,
        instagram: "plovcenter",
        links: { telegram: "https://t.me/plovcenter" },
      },
      new Set(),
      new Set(),
    );
    expect(plan.branchSlug).toBe("plov-tsentr");
    expect(plan.restaurantSlug).toBe("plov-tsentr");
    expect(plan.hoursKnown).toBe(true);
    expect(plan.telegram).toBe("plovcenter");
    expect(plan.addressUz).toBe("Iftixor 1");
  });
});
