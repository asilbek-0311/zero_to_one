import { describe, expect, it } from "vitest";
import { parseDateParam, parseQueryParam, parseStatusParam, shiftDate } from "./params";

describe("admin search params", () => {
  it("accepts real dates only", () => {
    expect(parseDateParam("2026-12-19")).toBe("2026-12-19");
    expect(parseDateParam("2026-02-30")).toBeNull();
    expect(parseDateParam("19.12.2026")).toBeNull();
    expect(parseDateParam(["2026-12-19"])).toBeNull();
    expect(parseDateParam(undefined)).toBeNull();
    expect(parseDateParam("1999-01-01")).toBeNull();
  });

  it("falls back to all statuses", () => {
    expect(parseStatusParam("seated")).toBe("seated");
    expect(parseStatusParam("drop table")).toBe("all");
    expect(parseStatusParam(undefined)).toBe("all");
  });

  it("trims long queries", () => {
    expect(parseQueryParam("x".repeat(200))).toHaveLength(80);
    expect(parseQueryParam(undefined)).toBe("");
  });

  it("shifts dates across months and years", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
  });
});
