import { describe, expect, it } from "vitest";
import {
  canMarkArrival,
  classifyHandledVia,
  parsePlatformBookingFilters,
  sortPlatformBookings,
  type PlatformBookingRow,
} from "./booking-filters";

const NOW = new Date("2026-12-19T12:00:00Z").getTime();

function row(id: string, status: PlatformBookingRow["status"], hoursOffset: number): PlatformBookingRow {
  return {
    id,
    status,
    startsAt: new Date(NOW + hoursOffset * 3_600_000).toISOString(),
    partySize: 2,
    guestName: "Aziza",
    guestPhone: "+998901234567",
    occasion: null,
    note: null,
    tableLabel: "4",
    branchId: "00000000-0000-0000-0000-000000000001",
    branchSlug: "bahor",
    branchName: "Bahor",
    branchPhone: "+998712000000",
    bookingVia: "restaurant",
    hasStaffChat: true,
    staffChatTitle: "Bahor Staff",
    handledVia: null,
    restaurantId: "00000000-0000-0000-0000-000000000002",
    restaurantName: "Bahor Bistro",
    createdAt: new Date(NOW).toISOString(),
  };
}

describe("parsePlatformBookingFilters", () => {
  it("defaults to status=all and ignores invalid UUIDs", () => {
    expect(parsePlatformBookingFilters({ status: "bogus", branch: "not-a-uuid", q: "  aziza " })).toEqual({
      status: "all",
      branchId: undefined,
      q: "aziza",
    });
  });

  it("keeps valid status and branch UUID", () => {
    const id = "0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b";
    expect(parsePlatformBookingFilters({ status: "requested", branch: id })).toEqual({
      status: "requested",
      branchId: id,
      q: undefined,
    });
  });
});

describe("sortPlatformBookings", () => {
  it("places pending requests first, then upcoming confirmed soonest first, then past newest first", () => {
    const rows = [
      row("past-old", "completed", -48),
      row("conf-later", "confirmed", 6),
      row("req-later", "requested", 5),
      row("past-recent", "declined", -2),
      row("conf-soon", "confirmed", 2),
      row("req-soon", "requested", 1),
    ];
    expect(sortPlatformBookings(rows, NOW).map((r) => r.id)).toEqual([
      "req-soon",
      "req-later",
      "conf-soon",
      "conf-later",
      "past-recent",
      "past-old",
    ]);
  });
});

describe("classifyHandledVia", () => {
  it("maps booking events to their handling channel", () => {
    expect(classifyHandledVia({ type: "status_changed", toStatus: "confirmed", meta: { actor: "staff", reason: "telegram_staff_chat" } })).toBe("telegram_group");
    expect(classifyHandledVia({ type: "status_changed", toStatus: "confirmed", meta: { actor: "staff", reason: "telegram_backup_chat" } })).toBe("telegram_ops");
    expect(classifyHandledVia({ type: "status_changed", toStatus: "confirmed", meta: { actor: "staff", reason: "platform_admin" } })).toBe("platform");
    expect(classifyHandledVia({ type: "status_changed", toStatus: "confirmed", meta: { actor: "staff" } })).toBe("admin");
    expect(classifyHandledVia({ type: "status_changed", toStatus: "cancelled", meta: { actor: "guest", reason: "guest_cancelled_in_telegram" } })).toBe("guest");
    expect(classifyHandledVia({ type: "finalized", toStatus: "confirmed", meta: { actor: "guest", via: "telegram" } })).toBe("auto");
    expect(classifyHandledVia(null)).toBeNull();
  });
});

describe("canMarkArrival", () => {
  const start = "2026-12-20T14:00:00.000Z";
  const at = (minutes: number) => new Date(start).getTime() + minutes * 60_000;

  it("opens half an hour before the booked time and stays open", () => {
    expect(canMarkArrival({ status: "confirmed", startsAt: start }, at(-31))).toBe(false);
    expect(canMarkArrival({ status: "confirmed", startsAt: start }, at(-30))).toBe(true);
    expect(canMarkArrival({ status: "confirmed", startsAt: new Date(start) }, at(60 * 24))).toBe(true);
  });

  it("is only for confirmed bookings", () => {
    for (const status of ["requested", "declined", "cancelled", "seated", "no_show"] as const) {
      expect(canMarkArrival({ status, startsAt: start }, at(5))).toBe(false);
    }
  });
});
