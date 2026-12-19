import { describe, expect, it } from "vitest";
import { chartDays } from "./stats";

describe("chartDays", () => {
  it("covers the period and ends today", () => {
    const month = chartDays("2026-11-21", "2026-12-18", "2026-12-20");
    expect(month).toHaveLength(30);
    expect([month[0], month.at(-1)]).toEqual(["2026-11-21", "2026-12-20"]);
  });

  it("shows at least a week, so one day is not a lonely bar", () => {
    expect(chartDays("2026-12-20", "2026-12-18", "2026-12-20")).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
  });

  it("starts with the first data when the period is everything, up to 60 days", () => {
    expect(chartDays(null, "2026-12-10", "2026-12-20")[0]).toBe("2026-12-10");
    expect(chartDays(null, null, "2026-12-20")).toHaveLength(7);
    expect(chartDays(null, "2025-01-01", "2026-12-20")).toHaveLength(60);
  });
});
