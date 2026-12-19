import { describe, expect, it } from "vitest";
import { canGuestCancel, splitBookings, type MyBooking } from "./my-bookings";

const now = new Date("2026-12-19T12:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

function booking(id: string, status: MyBooking["status"], startsAt: Date): MyBooking {
  return {
    id,
    status,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 2 * 3_600_000),
    partySize: 2,
    guestName: "Aziza",
    occasion: null,
    tableLabel: "4",
    branchSlug: "b",
    branchName: "B",
    branchPhone: null,
    addressUz: null,
    addressRu: null,
    addressEn: null,
    lat: null,
    lng: null,
    restaurantSlug: "r",
    cancelCutoffMinutes: 120,
  };
}

describe("canGuestCancel", () => {
  it("allows requested and confirmed before the cutoff", () => {
    expect(canGuestCancel(booking("a", "confirmed", hoursFromNow(3)), now)).toBe("ok");
    expect(canGuestCancel(booking("a", "requested", hoursFromNow(2)), now)).toBe("ok");
  });

  it("refuses inside the cutoff", () => {
    expect(canGuestCancel(booking("a", "confirmed", hoursFromNow(1.9)), now)).toBe("too_late");
  });

  it("refuses other statuses", () => {
    expect(canGuestCancel(booking("a", "seated", hoursFromNow(5)), now)).toBe("not_cancellable");
    expect(canGuestCancel(booking("a", "cancelled", hoursFromNow(5)), now)).toBe("not_cancellable");
  });
});

describe("splitBookings", () => {
  it("puts future active bookings in upcoming, soonest first, the rest in past", () => {
    const list = [
      booking("late", "confirmed", hoursFromNow(48)),
      booking("soon", "requested", hoursFromNow(2)),
      booking("done", "completed", hoursFromNow(-24)),
      booking("cancelled-future", "cancelled", hoursFromNow(10)),
      booking("stale-confirmed", "confirmed", hoursFromNow(-30)),
      booking("seated", "seated", hoursFromNow(-1)),
    ];
    const { upcoming, past } = splitBookings(list, now);
    expect(upcoming.map((b) => b.id)).toEqual(["seated", "soon", "late"]);
    expect(past.map((b) => b.id)).toEqual(["done", "cancelled-future", "stale-confirmed"]);
  });
});
