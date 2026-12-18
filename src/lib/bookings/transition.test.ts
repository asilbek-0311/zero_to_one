import { describe, expect, it } from "vitest";
import { resolveStaffChatId, timestampsFor, toMessageLocale, type BookingRow } from "./transition";

const now = new Date("2027-01-15T15:00:00Z");
const earlier = new Date("2027-01-15T14:00:00Z");
const row = (over: Partial<BookingRow> = {}) => ({ seatedAt: null, clearedAt: null, ...over }) as BookingRow;

describe("timestampsFor", () => {
  it("sets the timestamp of the new status and keeps existing ones", () => {
    expect(timestampsFor(row(), "seated", "staff", now)).toEqual({ seatedAt: now });
    expect(timestampsFor(row({ seatedAt: earlier }), "seated", "staff", now)).toEqual({ seatedAt: earlier });
    expect(timestampsFor(row(), "clearing", "staff", now)).toEqual({ clearedAt: now });
    expect(timestampsFor(row({ clearedAt: earlier }), "completed", "system", now)).toEqual({ clearedAt: earlier, completedAt: now });
    expect(timestampsFor(row(), "cancelled", "guest", now)).toEqual({ cancelledAt: now, cancelledBy: "guest" });
    expect(timestampsFor(row(), "confirmed", "staff", now)).toEqual({});
  });
});

describe("resolveStaffChatId", () => {
  it("prefers the branch chat, then the env chat", () => {
    expect(resolveStaffChatId(-100123, "-100999")).toBe("-100123");
    expect(resolveStaffChatId(null, " -100999 ")).toBe("-100999");
    expect(resolveStaffChatId(null, "")).toBeNull();
    expect(resolveStaffChatId(undefined, undefined)).toBeNull();
  });
});

describe("toMessageLocale", () => {
  it("maps app locales to message locales (en falls back to ru)", () => {
    expect(toMessageLocale("ru")).toBe("ru");
    expect(toMessageLocale("en")).toBe("ru");
    expect(toMessageLocale("uz")).toBe("uz");
    expect(toMessageLocale(null)).toBe("uz");
  });
});
