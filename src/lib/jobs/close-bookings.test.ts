import { describe, expect, it } from "vitest";
import { isClearingDue } from "./close-bookings";

const NOW = new Date("2027-01-15T15:00:00.000Z");
const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60_000);

describe("isClearingDue", () => {
  it("is true at or after clearingMinutes from clearedAt", () => {
    expect(isClearingDue(minsAgo(10), minsAgo(30), 10, NOW)).toBe(true);
    expect(isClearingDue(minsAgo(11), minsAgo(30), 10, NOW)).toBe(true);
    expect(isClearingDue(minsAgo(9), minsAgo(30), 10, NOW)).toBe(false);
  });

  it("falls back to updatedAt when clearedAt is null", () => {
    expect(isClearingDue(null, minsAgo(15), 10, NOW)).toBe(true);
    expect(isClearingDue(null, minsAgo(5), 10, NOW)).toBe(false);
  });

  it("respects zero clearingMinutes", () => {
    expect(isClearingDue(NOW, NOW, 0, NOW)).toBe(true);
  });
});
