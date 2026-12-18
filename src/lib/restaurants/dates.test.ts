import { describe, expect, it } from "vitest";
import { clampDate, upcomingDates } from "./dates";

describe("upcomingDates", () => {
  it("lists consecutive local dates across a month and year end", () => {
    expect(upcomingDates("2026-12-30", 4)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("returns nothing for a zero count", () => {
    expect(upcomingDates("2026-12-30", 0)).toEqual([]);
  });
});

describe("clampDate", () => {
  it("keeps dates in range and falls back to today otherwise", () => {
    expect(clampDate("2026-12-21", "2026-12-19", 30)).toBe("2026-12-21");
    expect(clampDate("2026-12-18", "2026-12-19", 30)).toBe("2026-12-19");
    expect(clampDate("2027-03-01", "2026-12-19", 30)).toBe("2026-12-19");
    expect(clampDate(null, "2026-12-19", 30)).toBe("2026-12-19");
  });
});
