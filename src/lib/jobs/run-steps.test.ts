import { afterEach, describe, expect, it, vi } from "vitest";
import { runSteps, stepsResponse } from "./run-steps";

afterEach(() => vi.restoreAllMocks());

describe("runSteps", () => {
  it("keeps running after a failing step and reports it by name", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "info").mockImplementation(() => {});
    const order: string[] = [];
    const report = await runSteps({
      a: async () => (order.push("a"), { n: 1 }),
      b: async () => {
        order.push("b");
        throw new Error("boom +998901234567");
      },
      c: async () => (order.push("c"), { n: 3 }),
    });
    expect(order).toEqual(["a", "b", "c"]);
    expect(report).toEqual({ ok: false, results: { a: { n: 1 }, c: { n: 3 } }, failed: ["b"] });
    expect(error).toHaveBeenCalledOnce();
    expect(stepsResponse(report).status).toBe(500);
  });

  it("returns 200 when all steps pass", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const report = await runSteps({ a: async () => ({ n: 0 }) });
    expect(stepsResponse(report).status).toBe(200);
    expect(await stepsResponse(report).json()).toEqual({ ok: true, results: { a: { n: 0 } }, failed: [] });
  });
});
