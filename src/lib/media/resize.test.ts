import { describe, expect, it } from "vitest";
import { fitWithin } from "./resize";

describe("fitWithin", () => {
  it("keeps images that already fit", () => {
    expect(fitWithin({ width: 1200, height: 800 })).toEqual({ width: 1200, height: 800 });
    expect(fitWithin({ width: 2000, height: 2000 })).toEqual({ width: 2000, height: 2000 });
  });

  it("scales the long edge down to 2000 and keeps the aspect ratio", () => {
    expect(fitWithin({ width: 4000, height: 3000 })).toEqual({ width: 2000, height: 1500 });
    expect(fitWithin({ width: 3024, height: 4032 })).toEqual({ width: 1500, height: 2000 });
  });

  it("never returns a zero edge", () => {
    expect(fitWithin({ width: 100000, height: 10 })).toEqual({ width: 2000, height: 1 });
  });

  it("takes a custom limit", () => {
    expect(fitWithin({ width: 800, height: 400 }, 400)).toEqual({ width: 400, height: 200 });
  });
});
