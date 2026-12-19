import { describe, expect, it } from "vitest";
import ru from "../../../messages/admin/ru.json";
import uz from "../../../messages/admin/uz.json";
import { adminTranslator, isAdminLocale, resolveAdminLocale } from "./i18n";

function keys(obj: unknown, prefix = ""): string[] {
  if (typeof obj !== "object" || obj === null) return [prefix];
  return Object.entries(obj).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe("admin messages", () => {
  it("uz and ru have the same keys", () => {
    expect(keys(ru).toSorted()).toEqual(keys(uz).toSorted());
  });

  it("Uzbek copy uses typographic apostrophes (ASCII ' is an ICU escape)", () => {
    const strings = keys(uz).map((k) => k.split(".").reduce<unknown>((o, p) => (o as Record<string, unknown>)[p], uz));
    expect(strings.filter((s) => typeof s === "string" && s.includes("'"))).toEqual([]);
  });

  it("formats plurals in both languages", () => {
    expect(adminTranslator("ru")("floor.partyMeta", { count: 3 })).toBe("3 гостя");
    expect(adminTranslator("uz")("floor.partyMeta", { count: 3 })).toBe("3 mehmon");
  });
});

describe("resolveAdminLocale", () => {
  it("defaults to Uzbek and maps English to Russian", () => {
    expect(resolveAdminLocale(null)).toBe("uz");
    expect(resolveAdminLocale("uz")).toBe("uz");
    expect(resolveAdminLocale("ru")).toBe("ru");
    expect(resolveAdminLocale("en")).toBe("ru");
    expect(resolveAdminLocale("fr")).toBe("uz");
  });
  it("validates locale strings", () => {
    expect(isAdminLocale("ru")).toBe(true);
    expect(isAdminLocale("en")).toBe(false);
    expect(isAdminLocale(undefined)).toBe(false);
  });
});
