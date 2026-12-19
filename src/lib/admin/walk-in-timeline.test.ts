import { describe, expect, it } from "vitest";
import { durationForParty, DEFAULT_BOOKING_SETTINGS } from "@/lib/booking-settings";
import { formatPhone, formatUzs, hhmm, isoDate } from "./format";
import { dayWindow, hourTicks, layoutBars, percentOf, snapTo } from "./timeline";
import type { FloorBooking, FloorRules } from "./types";
import { partyDuration, walkInDuration, walkInFits } from "./walk-in";

const MIN = 60_000;
const HOUR = 60 * MIN;
const NOW = Date.UTC(2026, 11, 19, 14, 0); // 19:00 Tashkent

const rules: FloorRules = {
  bufferMinutes: 10,
  walkInMinMinutes: 45,
  clearingMinutes: 10,
  durationByParty: { "1-2": 90, "3-6": 120, "7+": 180 },
};

describe("partyDuration", () => {
  it("matches durationForParty from booking settings", () => {
    for (const party of [1, 2, 3, 6, 7, 12]) {
      expect(partyDuration(DEFAULT_BOOKING_SETTINGS.durationByParty, party)).toBe(
        durationForParty(DEFAULT_BOOKING_SETTINGS, party),
      );
    }
  });
});

describe("walkInDuration", () => {
  it("uses the full party length when the table is free all evening", () => {
    expect(walkInDuration({ rules, party: 4, now: NOW, nextStart: null })).toBe(120);
  });
  it("shortens the visit to end before the next booking and its buffer", () => {
    expect(walkInDuration({ rules, party: 4, now: NOW, nextStart: NOW + 70 * MIN })).toBe(60);
  });
  it("never goes below the walk-in minimum", () => {
    expect(walkInDuration({ rules, party: 2, now: NOW, nextStart: NOW + 20 * MIN })).toBe(45);
  });
  it("never goes below the minimum even for short party lengths", () => {
    const short = { ...rules, durationByParty: { "1-2": 30 } };
    expect(walkInDuration({ rules: short, party: 2, now: NOW, nextStart: null })).toBe(45);
  });
});

describe("walkInFits", () => {
  it("needs minimum length plus buffer before the next booking", () => {
    expect(walkInFits(rules, NOW, null)).toBe(true);
    expect(walkInFits(rules, NOW, NOW + 55 * MIN)).toBe(true);
    expect(walkInFits(rules, NOW, NOW + 54 * MIN)).toBe(false);
  });
});

function bar(id: string, startsAt: number, minutes: number): FloorBooking {
  return {
    id,
    tableId: "t1",
    partySize: 2,
    startsAt,
    endsAt: startsAt + minutes * MIN,
    blockedUntil: startsAt + (minutes + 10) * MIN,
    status: "confirmed",
    source: "web",
    guestId: null,
    name: null,
    phone: null,
    tags: [],
    guestNotes: null,
    allergies: null,
    visits: 0,
    spendUzs: null,
    occasion: null,
    note: null,
    guestConfirmed: false,
    hasTelegram: false,
    seatedAt: null,
    clearedAt: null,
  };
}

describe("timeline layout", () => {
  const window = { start: NOW, end: NOW + 4 * HOUR };

  it("converts instants to clamped percentages", () => {
    expect(percentOf(window, NOW + HOUR)).toBe(25);
    expect(percentOf(window, NOW - HOUR)).toBe(0);
    expect(percentOf(window, NOW + 9 * HOUR)).toBe(100);
    expect(percentOf({ start: NOW, end: NOW }, NOW)).toBe(0);
  });

  it("places bars, clips at the edges and drops bookings outside", () => {
    const bars = layoutBars(
      [bar("late", NOW + 3 * HOUR, 120), bar("early", NOW - HOUR, 120), bar("out", NOW + 5 * HOUR, 60)],
      window,
    );
    expect(bars.map((b) => b.booking.id)).toEqual(["early", "late"]);
    expect(bars[0]).toMatchObject({ left: 0, width: 25, clippedStart: true, clippedEnd: false });
    expect(bars[1]).toMatchObject({ left: 75, width: 25, clippedStart: false, clippedEnd: true });
  });

  it("keeps tiny bars tappable", () => {
    expect(layoutBars([bar("x", NOW, 1)], window)[0].width).toBe(1.5);
  });

  it("lists whole hours", () => {
    expect(hourTicks({ start: NOW + 30 * MIN, end: NOW + 3 * HOUR })).toEqual([NOW + HOUR, NOW + 2 * HOUR, NOW + 3 * HOUR]);
  });

  it("stretches the day window to cover bookings and rounds to hours", () => {
    const opening = { start: NOW, end: NOW + 4 * HOUR };
    const fallback = { start: NOW - 8 * HOUR, end: NOW + 10 * HOUR };
    const w = dayWindow(opening, [bar("x", NOW + 3 * HOUR + 15 * MIN, 120)], fallback);
    expect(w).toEqual({ start: NOW, end: NOW + 6 * HOUR });
    expect(dayWindow(null, [], fallback)).toEqual(fallback);
  });

  it("snaps to the scrubber step", () => {
    expect(snapTo(NOW + 7 * MIN, 15)).toBe(NOW + 15 * MIN - 15 * MIN);
    expect(snapTo(NOW + 8 * MIN, 15)).toBe(NOW + 15 * MIN);
  });
});

describe("format", () => {
  it("shows Tashkent time and date", () => {
    expect(hhmm(NOW)).toBe("19:00");
    expect(isoDate(Date.UTC(2026, 11, 19, 20, 0))).toBe("2026-12-20");
  });
  it("groups Uzbek phones and sums", () => {
    expect(formatPhone("+998901234567")).toBe("+998 90 123 45 67");
    expect(formatPhone("+4915112345678")).toBe("+4915112345678");
    expect(formatPhone(null)).toBe("");
    expect(formatUzs(1250000)).toBe("1 250 000");
  });
});
