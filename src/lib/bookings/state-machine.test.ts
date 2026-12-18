import { describe, expect, it } from "vitest";
import { BOOKING_STATUSES } from "@/db/schema/enums";
import { assertTransition, canTransition, isTerminal, nextStatusesFrom } from "./state-machine";

describe("booking state machine", () => {
  it.each([
    ["pending", "requested"],
    ["pending", "confirmed"],
    ["pending", "expired"],
    ["requested", "confirmed"],
    ["requested", "declined"],
    ["requested", "cancelled"],
    ["requested", "seated"],
    ["confirmed", "seated"],
    ["confirmed", "cancelled"],
    ["confirmed", "no_show"],
    ["seated", "clearing"],
    ["seated", "completed"],
    ["clearing", "completed"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    ["requested", "completed"],
    ["confirmed", "clearing"],
    ["seated", "cancelled"],
    ["completed", "seated"],
    ["declined", "confirmed"],
    ["no_show", "seated"],
    ["expired", "requested"],
  ] as const)("rejects %s -> %s", (from, to) => {
    expect(canTransition(from, to)).toBe(false);
    expect(() => assertTransition(from, to)).toThrow(/Cannot move booking/);
  });

  it("marks end states as terminal", () => {
    const terminal = BOOKING_STATUSES.filter(isTerminal);
    expect(terminal.toSorted()).toEqual(["cancelled", "completed", "declined", "expired", "no_show"]);
    for (const status of terminal) expect(nextStatusesFrom(status)).toEqual([]);
  });
});
