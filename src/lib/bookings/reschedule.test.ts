import { describe, expect, it } from "vitest";
import { computeRescheduledWindow } from "./reschedule";

describe("computeRescheduledWindow", () => {
  it("preserves visit duration and buffer when moving start time", () => {
    const oldStart = new Date("2027-03-11T14:00:00.000Z");
    const oldEnd = new Date("2027-03-11T16:00:00.000Z"); // 120 min
    const oldBlocked = new Date("2027-03-11T16:15:00.000Z"); // 15 min buffer
    const newStart = new Date("2027-03-11T15:30:00.000Z");

    const next = computeRescheduledWindow(oldStart, oldEnd, oldBlocked, newStart);
    expect(next.startsAt.toISOString()).toBe("2027-03-11T15:30:00.000Z");
    expect(next.endsAt.toISOString()).toBe("2027-03-11T17:30:00.000Z");
    expect(next.blockedUntil.toISOString()).toBe("2027-03-11T17:45:00.000Z");
  });

  it("handles zero buffer cleanly", () => {
    const oldStart = new Date("2027-03-11T14:00:00.000Z");
    const oldEnd = new Date("2027-03-11T15:30:00.000Z");
    const newStart = new Date("2027-03-12T10:00:00.000Z");

    const next = computeRescheduledWindow(oldStart, oldEnd, oldEnd, newStart);
    expect(next.endsAt.toISOString()).toBe("2027-03-12T11:30:00.000Z");
    expect(next.blockedUntil.toISOString()).toBe("2027-03-12T11:30:00.000Z");
  });
});
