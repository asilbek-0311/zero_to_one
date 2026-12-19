import { describe, expect, it } from "vitest";
import { summarizeBranchStats, type StatBooking, type StatTable } from "./branch-stats";

const NOW = new Date("2027-03-11T14:00:00.000Z").getTime();
const MIN = 60_000;

const tables: StatTable[] = [
  { id: "t1", isActive: true },
  { id: "t2", isActive: true },
  { id: "t3", isActive: true },
  { id: "t4", isActive: false },
];

function booking(overrides: Partial<StatBooking> & Pick<StatBooking, "id" | "status">): StatBooking {
  return {
    tableId: "t1",
    partySize: 2,
    startsAt: NOW + 120 * MIN,
    endsAt: NOW + 240 * MIN,
    blockedUntil: NOW + 250 * MIN,
    ...overrides,
  };
}

describe("summarizeBranchStats", () => {
  it("counts requests, seated parties, guests and free active tables", () => {
    const bookings: StatBooking[] = [
      booking({ id: "b1", status: "seated", tableId: "t1", partySize: 4, startsAt: NOW - 30 * MIN, endsAt: NOW + 90 * MIN }),
      booking({ id: "b2", status: "requested", tableId: "t2", partySize: 2, startsAt: NOW + 20 * MIN }), // within 45 min -> soon
      booking({ id: "b3", status: "requested", tableId: "t3", partySize: 3, startsAt: NOW + 180 * MIN }), // later -> t3 still free now
      booking({ id: "b4", status: "requested", tableId: "t3", startsAt: NOW - 180 * MIN, endsAt: NOW - 60 * MIN, blockedUntil: NOW - 50 * MIN }), // past request ignored
      booking({ id: "b5", status: "cancelled", tableId: "t3", partySize: 6 }),
    ];

    expect(summarizeBranchStats(tables, bookings, NOW)).toEqual({
      requests: 2,
      seated: 1,
      seatedGuests: 4,
      freeTables: 1,
      totalTables: 3,
    });
  });

  it("handles an empty branch", () => {
    expect(summarizeBranchStats([], [], NOW)).toEqual({
      requests: 0,
      seated: 0,
      seatedGuests: 0,
      freeTables: 0,
      totalTables: 0,
    });
  });
});
