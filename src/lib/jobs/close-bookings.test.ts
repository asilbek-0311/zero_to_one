import { describe, expect, it, vi } from "vitest";
import { InvalidTransitionError } from "@/lib/bookings/state-machine";
import { isClearingDue, settleEach } from "./close-bookings";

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

describe("settleEach", () => {
  it("counts unexpected per-row failures and keeps going", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await settleEach("test", [1, 2, 3, 4], async (n) => {
      if (n === 2) throw new Error("boom");
      return n !== 4;
    });
    expect(result).toEqual({ done: 2, failed: 1 });
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it("skips expected transition races without counting them as failures", async () => {
    const result = await settleEach("test", [1, 2], async (n) => {
      if (n === 1) throw new InvalidTransitionError("clearing", "completed");
      return true;
    });
    expect(result).toEqual({ done: 1, failed: 0 });
  });
});
