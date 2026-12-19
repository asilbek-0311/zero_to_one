import { describe, expect, it } from "vitest";
import { phoneBookingSchema, rescheduleSchema } from "./booking-schemas";

const bookingId = "00000000-0000-4000-8000-000000000001";

describe("rescheduleSchema", () => {
  it("accepts a real date and time", () => {
    expect(rescheduleSchema.safeParse({ bookingId, date: "2028-02-29", time: "19:30" }).success).toBe(true);
  });

  it.each([
    ["2027-02-30", "19:00"],
    ["2027-13-01", "19:00"],
    ["2027-02-29", "19:00"],
    ["2027-04-31", "19:00"],
    ["2027-04-10", "24:00"],
    ["2027-04-10", "19:60"],
    ["2027-4-10", "19:00"],
  ])("rejects %s %s", (date, time) => {
    expect(rescheduleSchema.safeParse({ bookingId, date, time }).success).toBe(false);
  });
});

describe("phoneBookingSchema", () => {
  it("rejects impossible dates", () => {
    const base = { branchId: bookingId, guestName: "A", partySize: 2, time: "19:00" };
    expect(phoneBookingSchema.safeParse({ ...base, date: "2027-02-30" }).success).toBe(false);
    expect(phoneBookingSchema.safeParse({ ...base, date: "2027-02-28" }).success).toBe(true);
  });
});
