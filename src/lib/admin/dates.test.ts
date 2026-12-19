import { describe, expect, it } from "vitest";
import { formatDate } from "./dates";

// 2026-12-19 is a Saturday; 20:30 UTC is already the 20th in Tashkent.
const saturday = Date.parse("2026-12-19T07:00:00Z");
const lateEvening = Date.parse("2026-12-19T20:30:00Z");

describe("formatDate", () => {
  it("writes Uzbek dates without relying on the browser's locale data", () => {
    expect(formatDate(saturday, "weekday", "uz")).toBe("shanba");
    expect(formatDate(saturday, "dayMonth", "uz")).toBe("19-dekabr");
    expect(formatDate(saturday, "dayMonthShort", "uz")).toBe("19-dek");
    expect(formatDate(saturday, "full", "uz")).toBe("shan, 19-dekabr");
    expect(formatDate(saturday, "withYear", "uz")).toBe("19-dek, 2026");
  });

  it("uses the Tashkent day, not the UTC one", () => {
    expect(formatDate(lateEvening, "full", "uz")).toBe("yak, 20-dekabr");
    expect(formatDate(new Date(lateEvening), "day", "ru")).toBe("20");
  });

  it("writes Russian dates", () => {
    expect(formatDate(saturday, "dayMonth", "ru")).toBe("19 декабря");
    expect(formatDate(saturday, "weekday", "ru")).toBe("суббота");
  });
});
