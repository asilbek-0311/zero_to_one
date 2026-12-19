import { describe, expect, it } from "vitest";
import { batchLabels, GRID_ORIGIN, GRID_STEP, layoutBatch, nextTableNumber, PER_ROW } from "./table-batch";

describe("batchLabels", () => {
  it("numbers from the start value with the prefix", () => {
    expect(batchLabels({ prefix: "T", from: 7, count: 3 })).toEqual(["T7", "T8", "T9"]);
    expect(batchLabels({ prefix: "", from: 1, count: 2 })).toEqual(["1", "2"]);
  });
});

describe("layoutBatch", () => {
  it("continues the grid after existing tables and wraps rows", () => {
    const cells = layoutBatch({ prefix: "T", from: 1, count: 2 }, PER_ROW - 1);
    expect(cells[0]).toEqual({ label: "T1", x: GRID_ORIGIN + (PER_ROW - 1) * GRID_STEP, y: GRID_ORIGIN });
    expect(cells[1]).toEqual({ label: "T2", x: GRID_ORIGIN, y: GRID_ORIGIN + GRID_STEP });
  });

  it("keeps coordinates on the 0–1000 grid", () => {
    for (const cell of layoutBatch({ prefix: "", from: 1, count: 50 }, 100)) {
      expect(cell.x).toBeLessThanOrEqual(1000);
      expect(cell.y).toBeLessThanOrEqual(1000);
    }
  });
});

describe("nextTableNumber", () => {
  it("is one past the highest trailing number", () => {
    expect(nextTableNumber(["T1", "T12", "VIP3", "Bar"])).toBe(13);
  });

  it("starts at 1 without numbered tables", () => {
    expect(nextTableNumber([])).toBe(1);
    expect(nextTableNumber(["Bar"])).toBe(1);
  });
});
