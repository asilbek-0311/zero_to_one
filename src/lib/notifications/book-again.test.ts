import { describe, expect, it } from "vitest";
import { bookAgainUrl } from "./book-again";

describe("bookAgainUrl", () => {
  it("builds the locale restaurant page", () => {
    expect(bookAgainUrl("https://joyband.uz", "uz", "plov-house")).toBe("https://joyband.uz/uz/r/plov-house");
    expect(bookAgainUrl("https://joyband.uz/", "ru", "plov-house")).toBe("https://joyband.uz/ru/r/plov-house");
  });

  it("omits the link without a usable public site URL", () => {
    expect(bookAgainUrl(undefined, "uz", "x")).toBeUndefined();
    expect(bookAgainUrl("  ", "uz", "x")).toBeUndefined();
    expect(bookAgainUrl("not a url", "uz", "x")).toBeUndefined();
    expect(bookAgainUrl("ftp://joyband.uz", "uz", "x")).toBeUndefined();
    expect(bookAgainUrl("http://localhost:3000", "uz", "x")).toBeUndefined();
  });
});
