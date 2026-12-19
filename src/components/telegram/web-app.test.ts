import { describe, expect, it } from "vitest";
import { isRootPath, localizedPath } from "./web-app";

const LOCALES = ["uz", "ru", "en"] as const;

describe("localizedPath", () => {
  it("swaps the locale segment for the user's language", () => {
    expect(localizedPath("/uz", "ru", LOCALES)).toBe("/ru");
    expect(localizedPath("/uz/r/bahor-bistro", "ru", LOCALES)).toBe("/ru/r/bahor-bistro");
  });

  it("changes nothing when the locale already matches, is unknown, or the path has no locale", () => {
    expect(localizedPath("/ru/me", "ru", LOCALES)).toBeNull();
    expect(localizedPath("/uz", "de", LOCALES)).toBeNull();
    expect(localizedPath("/admin", "ru", LOCALES)).toBeNull();
  });
});

describe("isRootPath", () => {
  it("treats the home of each app as root, everything deeper gets a Back button", () => {
    expect(isRootPath("/uz")).toBe(true);
    expect(isRootPath("/admin")).toBe(true);
    expect(isRootPath("/")).toBe(true);
    expect(isRootPath("/uz/me")).toBe(false);
    expect(isRootPath("/admin/b/123")).toBe(false);
  });
});
