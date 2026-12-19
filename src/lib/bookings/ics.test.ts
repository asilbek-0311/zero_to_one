import { describe, expect, it } from "vitest";
import { buildBookingIcs, escapeIcsText, foldIcsLine, formatIcsUtc, icsDataUrl } from "./ics";

describe("ics generator", () => {
  it("formats UTC timestamps in RFC 5545 basic format", () => {
    expect(formatIcsUtc("2027-03-11T14:00:00.000Z")).toBe("20270311T140000Z");
  });

  it("escapes commas, semicolons, backslashes and newlines", () => {
    expect(escapeIcsText("Oltin, Co; Hall\\1\nWindow")).toBe("Oltin\\, Co\\; Hall\\\\1\\nWindow");
  });

  it("folds lines longer than 75 UTF-8 bytes with CRLF + space", () => {
    const folded = foldIcsLine(`SUMMARY:${"А".repeat(60)}`);
    const lines = folded.split("\r\n");
    expect(lines.length).toBeGreaterThan(1);
    const enc = new TextEncoder();
    for (const line of lines) expect(enc.encode(line).length).toBeLessThanOrEqual(75);
    expect(lines.slice(1).every((l) => l.startsWith(" "))).toBe(true);
  });

  it("produces a valid VCALENDAR with CRLF line endings and data URL", () => {
    const ics = buildBookingIcs({
      uid: "0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b",
      summary: "Oltin Dasturxon, Yunusobod",
      location: "Namuna 14; Tashkent",
      description: "4 guests · +998 90 000 00 11",
      startsAt: "2027-03-11T14:00:00.000Z",
      endsAt: "2027-03-11T16:00:00.000Z",
    });
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("UID:0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b@joyband.uz\r\n");
    expect(ics).toContain("DTSTART:20270311T140000Z\r\n");
    expect(ics).toContain("DTEND:20270311T160000Z\r\n");
    expect(ics).toContain("SUMMARY:Oltin Dasturxon\\, Yunusobod\r\n");
    expect(ics).toContain("LOCATION:Namuna 14\\; Tashkent\r\n");
    expect(ics).toContain("END:VCALENDAR\r\n");
    expect(icsDataUrl(ics)).toMatch(/^data:text\/calendar;charset=utf-8,/);
  });
});
