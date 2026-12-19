import { describe, expect, it } from "vitest";
import { isValidSlug, slugify, SLUG_MAX } from "./slug";

describe("slugify", () => {
  it("lowercases and hyphenates Latin names", () => {
    expect(slugify("Oltin Choyxona  Chilonzor")).toBe("oltin-choyxona-chilonzor");
  });

  it("drops Uzbek apostrophes instead of splitting words", () => {
    expect(slugify("Bog'i Eram")).toBe("bogi-eram");
    expect(slugify("Oʻzbegim gʻuncha")).toBe("ozbegim-guncha");
    expect(slugify("Do‘stlar")).toBe("dostlar");
  });

  it("transliterates Russian and Uzbek Cyrillic", () => {
    expect(slugify("Ресторан Щука")).toBe("restoran-shuka");
    expect(slugify("Ўрта Осиё")).toBe("orta-osiyo");
    expect(slugify("Қўқон ғишт ҳовли")).toBe("qoqon-gisht-hovli");
  });

  it("strips accents, symbols and edge hyphens", () => {
    expect(slugify("  Café & Grill!  ")).toBe("cafe-grill");
    expect(slugify("---")).toBe("");
  });

  it("caps the length without a trailing hyphen", () => {
    const slug = slugify(`${"a".repeat(SLUG_MAX - 1)} b`);
    expect(slug.length).toBeLessThanOrEqual(SLUG_MAX);
    expect(slug.endsWith("-")).toBe(false);
  });

  it("always produces a valid slug for non-trivial names", () => {
    for (const name of ["Joyband", "Plov Center 1", "Самарқанд Дарвоза", "O'rda"]) {
      expect(isValidSlug(slugify(name))).toBe(true);
    }
  });
});

describe("isValidSlug", () => {
  it("accepts lowercase words joined by single hyphens", () => {
    expect(isValidSlug("oltin-1")).toBe(true);
    expect(isValidSlug("ab")).toBe(true);
  });

  it.each(["a", "Oltin", "oltin--1", "-oltin", "oltin-", "olt in", "oltin_1", "ош", "x".repeat(SLUG_MAX + 1)])(
    "rejects %s",
    (value) => expect(isValidSlug(value)).toBe(false),
  );
});
