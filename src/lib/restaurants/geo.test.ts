import { describe, expect, it } from "vitest";
import { distanceKm, formatNearCookie, parseNearCookie } from "./geo";

const AMIR_TEMUR = { lat: 41.3111, lng: 69.2797 };
const CHORSU = { lat: 41.3264, lng: 69.2353 };

describe("distanceKm", () => {
  it("is zero for the same point", () => {
    expect(distanceKm(AMIR_TEMUR, AMIR_TEMUR)).toBe(0);
  });

  it("measures a short city distance", () => {
    expect(distanceKm(AMIR_TEMUR, CHORSU)).toBeCloseTo(4.0, 0);
  });
});

describe("near cookie", () => {
  it("rounds to about 100 m so the exact spot is never stored", () => {
    expect(formatNearCookie({ lat: 41.311123, lng: 69.279789 })).toBe("41.311,69.280");
  });

  it("reads back what it writes", () => {
    expect(parseNearCookie(formatNearCookie(AMIR_TEMUR))).toEqual({ lat: 41.311, lng: 69.28 });
  });

  it.each([undefined, "", "abc", "41.3", "91,69", "41,181", "41,69,1", "NaN,NaN"])("rejects %j", (value) => {
    expect(parseNearCookie(value)).toBeNull();
  });
});
