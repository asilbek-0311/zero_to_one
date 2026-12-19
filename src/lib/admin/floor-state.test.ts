import { describe, expect, it } from "vitest";
import { BLOCKING_STATUSES } from "@/db/schema/enums";
import {
  comingIn,
  deriveTableStatus,
  freeTablesFor,
  goingOut,
  isOverdue,
  lateMinutes,
  newRequests,
  nextStartOnTable,
  suggestsNoShow,
} from "./floor-state";
import { TABLE_BLOCKING_STATUSES, type FloorBooking, type FloorTable } from "./types";

const MIN = 60_000;
const NOW = Date.UTC(2026, 11, 19, 14, 40); // 19:40 Tashkent

function booking(over: Partial<FloorBooking> = {}): FloorBooking {
  const startsAt = over.startsAt ?? NOW + 60 * MIN;
  const endsAt = over.endsAt ?? startsAt + 120 * MIN;
  return {
    id: "b1",
    tableId: "t1",
    partySize: 2,
    startsAt,
    endsAt,
    blockedUntil: over.blockedUntil ?? endsAt + 10 * MIN,
    status: "confirmed",
    source: "web",
    guestId: "g1",
    name: "Demo Aziz",
    phone: null,
    tags: [],
    guestNotes: null,
    allergies: null,
    visits: 0,
    spendUzs: null,
    occasion: null,
    note: null,
    guestConfirmed: true,
    hasTelegram: true,
    seatedAt: null,
    clearedAt: null,
    ...over,
  };
}

function table(over: Partial<FloorTable> = {}): FloorTable {
  return {
    id: "t1",
    label: "1",
    zoneId: "z1",
    seatsMin: 1,
    seatsMax: 4,
    shape: "rect",
    x: 0,
    y: 0,
    w: 80,
    h: 80,
    isActive: true,
    ...over,
  };
}

describe("TABLE_BLOCKING_STATUSES", () => {
  it("matches the database exclusion constraint list", () => {
    expect([...TABLE_BLOCKING_STATUSES]).toEqual([...BLOCKING_STATUSES]);
  });
});

describe("lateMinutes / suggestsNoShow (F6)", () => {
  it("is not late before starts_at + 1 min", () => {
    expect(lateMinutes(booking({ startsAt: NOW }), NOW + 30_000)).toBe(0);
  });
  it("is late from starts_at + 1 min while confirmed", () => {
    expect(lateMinutes(booking({ startsAt: NOW - 7 * MIN }), NOW)).toBe(7);
  });
  it("is never late once seated", () => {
    expect(lateMinutes(booking({ startsAt: NOW - 30 * MIN, status: "seated" }), NOW)).toBe(0);
  });
  it("suggests a no-show from 15 min, only for confirmed bookings", () => {
    expect(suggestsNoShow(booking({ startsAt: NOW - 14 * MIN }), NOW)).toBe(false);
    expect(suggestsNoShow(booking({ startsAt: NOW - 15 * MIN }), NOW)).toBe(true);
    expect(suggestsNoShow(booking({ startsAt: NOW - 30 * MIN, status: "requested" }), NOW)).toBe(false);
  });
});

describe("isOverdue", () => {
  it("flags seated parties 15 min past their end", () => {
    const b = booking({ status: "seated", startsAt: NOW - 150 * MIN, endsAt: NOW - 16 * MIN });
    expect(isOverdue(b, NOW)).toBe(true);
    expect(isOverdue({ ...b, endsAt: NOW - 10 * MIN }, NOW)).toBe(false);
  });
});

describe("deriveTableStatus (live)", () => {
  it("is free with no bookings", () => {
    const s = deriveTableStatus("t1", [], NOW, NOW);
    expect(s.state).toBe("free");
    expect(s.next).toBeNull();
  });

  it("is free but reports the next booking when it is far away", () => {
    const next = booking({ startsAt: NOW + 90 * MIN });
    const s = deriveTableStatus("t1", [next], NOW, NOW);
    expect(s.state).toBe("free");
    expect(s.next?.id).toBe("b1");
  });

  it("is arriving within 45 minutes of the next booking", () => {
    const s = deriveTableStatus("t1", [booking({ startsAt: NOW + 45 * MIN })], NOW, NOW);
    expect(s.state).toBe("soon");
  });

  it("is seated whatever the clock says, and overdue when late to leave", () => {
    const seated = booking({ status: "seated", startsAt: NOW - 200 * MIN, endsAt: NOW - 60 * MIN });
    const s = deriveTableStatus("t1", [seated], NOW, NOW);
    expect(s.state).toBe("seated");
    expect(s.overdue).toBe(true);
  });

  it("prefers seated over a waiting booking on the same table", () => {
    const seated = booking({ id: "a", status: "seated", startsAt: NOW - 60 * MIN });
    const waiting = booking({ id: "b", startsAt: NOW - 5 * MIN });
    expect(deriveTableStatus("t1", [waiting, seated], NOW, NOW).booking?.id).toBe("a");
  });

  it("is clearing after the guests left", () => {
    const s = deriveTableStatus("t1", [booking({ status: "clearing", startsAt: NOW - 120 * MIN })], NOW, NOW);
    expect(s.state).toBe("clearing");
  });

  it("is late when a confirmed guest has not arrived", () => {
    const s = deriveTableStatus("t1", [booking({ startsAt: NOW - 20 * MIN })], NOW, NOW);
    expect(s.state).toBe("late");
    expect(s.lateMinutes).toBe(20);
    expect(s.suggestNoShow).toBe(true);
  });

  it("is arriving in the first minute after the start", () => {
    const s = deriveTableStatus("t1", [booking({ startsAt: NOW - 30_000 })], NOW, NOW);
    expect(s.state).toBe("soon");
  });

  it("ignores other tables and non-blocking statuses", () => {
    const bookings = [
      booking({ id: "x", tableId: "t2", status: "seated" }),
      booking({ id: "y", status: "cancelled", startsAt: NOW - 5 * MIN }),
      booking({ id: "z", status: "completed", startsAt: NOW - 100 * MIN }),
    ];
    expect(deriveTableStatus("t1", bookings, NOW, NOW).state).toBe("free");
  });
});

describe("deriveTableStatus (preview)", () => {
  it("shows a future booking as booked over its whole block", () => {
    const b = booking({ startsAt: NOW + 60 * MIN });
    expect(deriveTableStatus("t1", [b], NOW + 90 * MIN, NOW).state).toBe("booked");
    expect(deriveTableStatus("t1", [b], b.blockedUntil, NOW).state).toBe("free");
  });

  it("keeps a seated party seated until its expected end", () => {
    const b = booking({ status: "seated", startsAt: NOW - 30 * MIN });
    expect(deriveTableStatus("t1", [b], NOW + 60 * MIN, NOW).state).toBe("seated");
  });

  it("never reports late in a preview", () => {
    const b = booking({ startsAt: NOW + 60 * MIN });
    expect(deriveTableStatus("t1", [b], NOW + 80 * MIN, NOW).state).toBe("booked");
  });
});

describe("lists", () => {
  const list = [
    booking({ id: "c2", startsAt: NOW + 90 * MIN }),
    booking({ id: "r1", status: "requested", startsAt: NOW + 30 * MIN }),
    booking({ id: "s1", status: "seated", startsAt: NOW - 60 * MIN, endsAt: NOW + 60 * MIN }),
    booking({ id: "s0", status: "clearing", startsAt: NOW - 100 * MIN, endsAt: NOW + 5 * MIN }),
    booking({ id: "x", status: "cancelled" }),
  ];
  it("coming in sorts waiting guests by time", () => {
    expect(comingIn(list).map((b) => b.id)).toEqual(["r1", "c2"]);
  });
  it("going out sorts by expected end", () => {
    expect(goingOut(list).map((b) => b.id)).toEqual(["s0", "s1"]);
  });
  it("new requests are only requested bookings", () => {
    expect(newRequests(list).map((b) => b.id)).toEqual(["r1"]);
  });
});

describe("freeTablesFor", () => {
  const tables = [
    table({ id: "big", label: "10", seatsMin: 4, seatsMax: 10 }),
    table({ id: "small", label: "2", seatsMin: 1, seatsMax: 2 }),
    table({ id: "mid", label: "3", seatsMin: 2, seatsMax: 4 }),
    table({ id: "off", label: "4", isActive: false }),
  ];
  const start = NOW + 60 * MIN;
  const blockedUntil = start + 130 * MIN;

  it("lists free active tables, fitting and smallest first", () => {
    const res = freeTablesFor({ tables, bookings: [], party: 2, start, blockedUntil });
    expect(res.map((c) => [c.table.id, c.fits])).toEqual([
      ["small", true],
      ["mid", true],
      ["big", false],
    ]);
  });

  it("drops tables with an overlapping blocking booking, except the one being moved", () => {
    const other = booking({ id: "o", tableId: "mid", startsAt: start + 30 * MIN });
    const moving = booking({ id: "m", tableId: "small", startsAt: start });
    const res = freeTablesFor({
      tables,
      bookings: [other, moving],
      party: 2,
      start,
      blockedUntil,
      excludeBookingId: "m",
      excludeTableId: "small",
    });
    expect(res.map((c) => c.table.id)).toEqual(["big"]);
  });

  it("treats back-to-back bookings as free (half-open ranges)", () => {
    const before = booking({ id: "o", tableId: "mid", startsAt: start - 130 * MIN, blockedUntil: start });
    const res = freeTablesFor({ tables, bookings: [before], party: 3, start, blockedUntil });
    expect(res[0].table.id).toBe("mid");
  });
});

describe("nextStartOnTable", () => {
  it("finds the next blocking start after a time", () => {
    const list = [
      booking({ id: "a", startsAt: NOW + 120 * MIN }),
      booking({ id: "b", startsAt: NOW + 60 * MIN }),
      booking({ id: "c", startsAt: NOW + 30 * MIN, status: "cancelled" }),
    ];
    expect(nextStartOnTable("t1", list, NOW)).toBe(NOW + 60 * MIN);
    expect(nextStartOnTable("t2", list, NOW)).toBeNull();
  });
});
