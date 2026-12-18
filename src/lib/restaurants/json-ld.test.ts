import { describe, expect, it } from "vitest";
import { jsonLdString, languageAlternates, pageSeo } from "./seo";
import { restaurantJsonLd } from "./json-ld";

describe("restaurantJsonLd", () => {
  it("describes a restaurant with address, geo, cuisine, price and hours", () => {
    const ld = restaurantJsonLd({
      name: "Bahor Bistro Mirobod",
      url: "https://joyband.uz/ru/r/bahor-bistro-mirobod",
      address: "ул. Ойбек, 5",
      city: "Tashkent",
      district: "Mirobod",
      phone: "+998 90 000 00 31",
      lat: 41.3,
      lng: 69.28,
      cuisines: ["Европейская"],
      priceLevel: 3,
      hours: { mon: [{ open: "12:00", close: "15:00" }, { open: "18:00", close: "23:00" }] },
    });
    expect(ld).toMatchObject({
      "@type": "Restaurant",
      telephone: "+998 90 000 00 31",
      address: { addressLocality: "Tashkent", addressCountry: "UZ", streetAddress: "ул. Ойбек, 5" },
      geo: { latitude: 41.3, longitude: 69.28 },
      servesCuisine: ["Европейская"],
      priceRange: "$$$",
      acceptsReservations: true,
    });
    expect(ld.openingHoursSpecification).toHaveLength(2);
  });

  it("omits unknown fields", () => {
    const ld = restaurantJsonLd({ name: "X", url: "u", city: "Tashkent", cuisines: [], hours: {} });
    expect(ld).not.toHaveProperty("geo");
    expect(ld).not.toHaveProperty("priceRange");
    expect(ld).not.toHaveProperty("openingHoursSpecification");
  });
});

describe("seo helpers", () => {
  it("escapes characters that could close the script tag", () => {
    const out = jsonLdString({ name: "</script><script>alert(1)</script>&" });
    expect(out).not.toContain("<");
    expect(out).not.toContain(">");
    expect(JSON.parse(out)).toEqual({ name: "</script><script>alert(1)</script>&" });
  });

  it("lists only published locales in hreflang with an x-default", () => {
    expect(languageAlternates("/r/x")).toEqual({ uz: "/uz/r/x", ru: "/ru/r/x", "x-default": "/uz/r/x" });
  });

  it("noindexes English and points its canonical at Russian", () => {
    expect(pageSeo("en", "")).toMatchObject({ alternates: { canonical: "/ru" }, robots: { index: false } });
    expect(pageSeo("uz", "")).not.toHaveProperty("robots");
  });
});
