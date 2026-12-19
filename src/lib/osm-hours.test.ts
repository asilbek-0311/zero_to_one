import { describe, expect, it } from "vitest";
import { parseOsmHours } from "./osm-hours";

const day = (open: string, close: string) => [{ open, close }];

describe("parseOsmHours", () => {
  it("reads one rule for the whole week", () => {
    const hours = parseOsmHours("Mo-Su 09:00-23:00");
    expect(hours?.mon).toEqual(day("09:00", "23:00"));
    expect(hours?.sun).toEqual(day("09:00", "23:00"));
    expect(parseOsmHours("10:00-24:00")?.wed).toEqual(day("10:00", "00:00"));
  });

  it("reads lists, ranges that wrap, and closings after midnight", () => {
    const hours = parseOsmHours("Fr-Sa 14:00-02:00; Mo-Th,Su 14:00-00:00");
    expect(hours?.fri).toEqual(day("14:00", "02:00"));
    expect(hours?.sun).toEqual(day("14:00", "00:00"));
    expect(parseOsmHours("Sa-Mo 10:00-22:00")).toMatchObject({ sat: day("10:00", "22:00"), mon: day("10:00", "22:00"), tue: [] });
  });

  it("forgives the slips found in the data", () => {
    expect(parseOsmHours("Mo-Th, Su 11:00-23:00 Fr-Sat 11:00-02:00")).toMatchObject({ mon: day("11:00", "23:00"), sat: day("11:00", "02:00") });
    expect(parseOsmHours("Mo-Th 10:00-22:00, Fr-St 10:00-23:00, Su 10:00-22:00")?.sat).toEqual(day("10:00", "23:00"));
  });

  it("keeps breaks and days off", () => {
    expect(parseOsmHours("Mo-Su 06:30-11:00, 12:00-15:00, 18:00-22:30")?.tue).toHaveLength(3);
    expect(parseOsmHours("Mo-Su 10:00-22:00; Mo off")).toMatchObject({ mon: [], tue: day("10:00", "22:00") });
    expect(parseOsmHours("24/7")?.mon).toEqual(day("00:00", "00:00"));
  });

  it("gives up on anything it does not understand", () => {
    for (const raw of [null, "", "by appointment", "Mo-Su 25:00-27:00", "Mo-Su 10:00", "sunrise-sunset", "Mo-Su off"]) expect(parseOsmHours(raw)).toBeNull();
  });
});
