import { describe, expect, it } from "vitest";
import { discoveryQuery, parseDiscoveryParams, slotQuerySchema } from "./params";

describe("slotQuerySchema", () => {
  it("accepts and coerces a valid query", () => {
    expect(slotQuerySchema.parse({ slug: "oltin-dasturxon-yunusobod", date: "2026-12-31", party: "6" })).toEqual({
      slug: "oltin-dasturxon-yunusobod",
      date: "2026-12-31",
      party: 6,
    });
  });

  it.each([
    [{ slug: "Bad Slug", date: "2026-12-31", party: 2 }],
    [{ slug: "a--b", date: "2026-12-31", party: 2 }],
    [{ slug: "ok", date: "2026-13-01", party: 2 }],
    [{ slug: "ok", date: "2026-02-29", party: 2 }],
    [{ slug: "ok", date: "31.12.2026", party: 2 }],
    [{ slug: "ok", date: "2026-12-31", party: 0 }],
    [{ slug: "ok", date: "2026-12-31", party: 2.5 }],
    [{ slug: "ok", date: "2026-12-31", party: 51 }],
  ])("rejects %j", (input) => {
    expect(slotQuerySchema.safeParse(input).success).toBe(false);
  });

  it("accepts a leap day", () => {
    expect(slotQuerySchema.safeParse({ slug: "ok", date: "2028-02-29", party: 2 }).success).toBe(true);
  });
});

describe("parseDiscoveryParams", () => {
  it("defaults to no filters and a party of 2", () => {
    expect(parseDiscoveryParams({})).toEqual({ q: "", cuisine: null, price: null, date: null, party: 2, time: null, near: false, partner: false, mood: null });
  });

  it("reads valid values and the first of repeated params", () => {
    expect(
      parseDiscoveryParams({ q: "  plov ", cuisine: ["uzbek", "grill"], price: "3", date: "2026-12-24", party: "5", time: "19:00" }),
    ).toEqual({ q: "plov", cuisine: "uzbek", price: 3, date: "2026-12-24", party: 5, time: "19:00", near: false, partner: false, mood: null });
  });

  it("drops invalid values instead of failing", () => {
    expect(parseDiscoveryParams({ cuisine: "<script>", price: "9", date: "tomorrow", party: "-1", time: "7pm" })).toEqual({
      q: "",
      cuisine: null,
      price: null,
      date: null,
      party: 2,
      time: null,
      near: false,
      partner: false,
      mood: null,
    });
  });

  it("reads a known mood and ignores others", () => {
    expect(parseDiscoveryParams({ mood: "date-night" }).mood).toBe("date-night");
    expect(parseDiscoveryParams({ mood: "rave" }).mood).toBeNull();
  });

  it("reads the near-me and partners-only switches only when set to 1", () => {
    expect(parseDiscoveryParams({ near: "1", partner: "1" })).toMatchObject({ near: true, partner: true });
    expect(parseDiscoveryParams({ near: "yes", partner: "0" })).toMatchObject({ near: false, partner: false, mood: null });
  });
});

describe("discoveryQuery", () => {
  it("omits empty values and the default party", () => {
    expect(discoveryQuery({ q: "", cuisine: "uzbek", price: null, party: 2, time: "20:00" })).toEqual({
      cuisine: "uzbek",
      time: "20:00",
    });
    expect(discoveryQuery({ party: 4 })).toEqual({ party: "4" });
  });

  it("writes switches as 1 and drops them when off", () => {
    expect(discoveryQuery({ near: true, partner: false })).toEqual({ near: "1" });
  });
});
