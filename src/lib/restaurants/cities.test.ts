import { describe, expect, it } from "vitest";
import { cityDisplayName, isValidCitySlug, publishedCities } from "./cities";

describe("cities", () => {
  it("resolves known city names per locale and title-cases unknown ones", () => {
    expect(cityDisplayName("tashkent", "uz")).toBe("Toshkent");
    expect(cityDisplayName("tashkent", "ru")).toBe("Ташкент");
    expect(cityDisplayName("tashkent", "en")).toBe("Tashkent");
    expect(cityDisplayName("samarkand", "ru")).toBe("Самарканд");
    expect(cityDisplayName("new-city", "uz")).toBe("New City");
  });

  it("extracts sorted unique valid city slugs from branches", () => {
    expect(
      publishedCities([
        { city: "Tashkent" },
        { city: "samarkand" },
        { city: "tashkent" },
        { city: "bad slug!" },
      ]),
    ).toEqual(["samarkand", "tashkent"]);
    expect(isValidCitySlug("tashkent")).toBe(true);
    expect(isValidCitySlug("Bad_Slug")).toBe(false);
  });
});
