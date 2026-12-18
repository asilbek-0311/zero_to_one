import { describe, expect, it } from "vitest";
import { DEFAULT_BOOKING_SETTINGS, type BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";
import { localDateTime } from "@/lib/time";
import { getAvailableSlots, suggestTable, type Block, type SlotTable } from "./slots";

// 2026-12-21 is a Monday.
const DATE = "2026-12-21";
const at = (time: string, date = DATE) => localDateTime(date, time);

const hours: OpeningHours = { mon: [{ open: "12:00", close: "23:00" }] };
const settings: BookingSettings = {
  ...DEFAULT_BOOKING_SETTINGS,
  slotMinutes: 30,
  durationByParty: { "1-2": 120, "3-6": 120, "7+": 150 },
  bufferMinutes: 10,
  minNoticeMinutes: 60,
  lastBookingBeforeCloseMinutes: 60,
};

const t2: SlotTable = { id: "t2", label: "2", seatsMin: 1, seatsMax: 2, isActive: true };
const t4: SlotTable = { id: "t4", label: "4", seatsMin: 2, seatsMax: 4, isActive: true };
const t8: SlotTable = { id: "t8", label: "8", seatsMin: 5, seatsMax: 8, isActive: true };
const tables = [t8, t4, t2];

const earlyNow = at("09:00");

function slots(overrides: Partial<Parameters<typeof getAvailableSlots>[0]> = {}) {
  return getAvailableSlots({
    date: DATE,
    party: 2,
    now: earlyNow,
    hours,
    settings,
    tables,
    blocks: [],
    ...overrides,
  });
}

describe("getAvailableSlots", () => {
  it("returns every slotMinutes from opening until close minus lastBookingBeforeClose", () => {
    const result = slots();
    expect(result[0].time).toBe("12:00");
    expect(result.at(-1)?.time).toBe("22:00");
    expect(result).toHaveLength(21);
  });

  it("returns nothing on a closed day", () => {
    expect(slots({ date: "2026-12-22" })).toEqual([]); // Tuesday, no hours
  });

  it("sets endsAt by party duration and blockedUntil with buffer", () => {
    const first = slots()[0];
    expect(first.startsAt).toEqual(at("12:00"));
    expect(first.endsAt).toEqual(at("14:00"));
    expect(first.blockedUntil).toEqual(at("14:10"));
  });

  it("hides slots inside the minimum notice window", () => {
    const result = slots({ now: at("15:10") });
    expect(result[0].time).toBe("16:30"); // 15:10 + 60 = 16:10 -> next slot 16:30
  });

  it("returns nothing beyond maxDaysAhead", () => {
    expect(slots({ now: localDateTime("2026-11-01", "09:00") })).toEqual([]);
  });

  it("returns nothing for parties above maxPartyOnline", () => {
    expect(slots({ party: settings.maxPartyOnline + 1 })).toEqual([]);
  });

  it("only offers tables whose seat range fits the party", () => {
    const result = slots({ party: 6 });
    expect(result[0].tableIds).toEqual(["t8"]);
    expect(slots({ party: 9 })).toEqual([]);
  });

  it("ignores inactive tables", () => {
    const result = slots({ party: 6, tables: [{ ...t8, isActive: false }, t4, t2] });
    expect(result).toEqual([]);
  });

  it("orders fitting tables smallest first", () => {
    expect(slots({ party: 2 })[0].tableIds).toEqual(["t2", "t4"]);
  });

  it("drops a table whose blocking booking overlaps, buffer included", () => {
    const blocks: Block[] = [{ tableId: "t2", startsAt: at("19:00"), blockedUntil: at("21:10") }];
    const result = slots({ blocks, tables: [t2] });
    const times = result.map((s) => s.time);
    // New 17:00 booking blocks until 19:10 -> overlaps 19:00. 16:30 ends 18:40 -> fine.
    expect(times).toContain("16:30");
    expect(times).not.toContain("17:00");
    expect(times).not.toContain("21:00");
    expect(times).toContain("21:30"); // starts after 21:10
  });

  it("treats touching ranges as free", () => {
    const blocks: Block[] = [{ tableId: "t2", startsAt: at("12:00"), blockedUntil: at("14:30") }];
    const times = slots({ blocks, tables: [t2] }).map((s) => s.time);
    expect(times).not.toContain("14:00");
    expect(times).toContain("14:30");
  });

  it("supports intervals that close after midnight", () => {
    const late: OpeningHours = { mon: [{ open: "18:00", close: "02:00" }] };
    const result = slots({ hours: late });
    expect(result[0].time).toBe("18:00");
    expect(result.at(-1)?.time).toBe("01:00");
    expect(result.at(-1)?.startsAt).toEqual(localDateTime("2026-12-22", "01:00"));
  });

  it("supports split shifts", () => {
    const split: OpeningHours = {
      mon: [
        { open: "12:00", close: "15:00" },
        { open: "18:00", close: "22:00" },
      ],
    };
    const times = slots({ hours: split }).map((s) => s.time);
    expect(times).toContain("14:00");
    expect(times).not.toContain("14:30");
    expect(times).not.toContain("16:00");
    expect(times).toContain("18:00");
    expect(times.at(-1)).toBe("21:00");
  });
});

describe("suggestTable", () => {
  const start = at("19:00");
  const until = at("21:10");

  it("picks the smallest fitting free table", () => {
    expect(suggestTable({ tables, party: 2, startsAt: start, blockedUntil: until, blocks: [] })?.id).toBe("t2");
  });

  it("skips a blocked table and falls back to the next size", () => {
    const blocks: Block[] = [{ tableId: "t2", startsAt: at("18:00"), blockedUntil: at("20:10") }];
    expect(suggestTable({ tables, party: 2, startsAt: start, blockedUntil: until, blocks })?.id).toBe("t4");
  });

  it("returns null when nothing fits", () => {
    expect(suggestTable({ tables, party: 12, startsAt: start, blockedUntil: until, blocks: [] })).toBeNull();
  });

  it("prefers tables whose minimum is closest to the party", () => {
    const a: SlotTable = { id: "a", label: "A", seatsMin: 1, seatsMax: 4, isActive: true };
    const b: SlotTable = { id: "b", label: "B", seatsMin: 3, seatsMax: 4, isActive: true };
    expect(suggestTable({ tables: [a, b], party: 4, startsAt: start, blockedUntil: until, blocks: [] })?.id).toBe("b");
  });
});
