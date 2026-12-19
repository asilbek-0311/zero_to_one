import { describe, expect, it } from "vitest";
import { checkMove, type MoveCheckBooking, type MoveCheckTable } from "./move-table";

const booking: MoveCheckBooking = { branchId: "br1", tableId: "t1", status: "confirmed", partySize: 4 };
const table: MoveCheckTable = { id: "t2", branchId: "br1", seatsMin: 2, seatsMax: 6, isActive: true };

describe("checkMove", () => {
  it("allows a fitting active table in the same branch", () => {
    expect(checkMove(booking, table)).toBeNull();
  });

  it.each(["requested", "confirmed", "seated", "pending"] as const)("allows moving a %s booking", (status) => {
    expect(checkMove({ ...booking, status }, table)).toBeNull();
  });

  it.each(["clearing", "completed", "cancelled", "declined", "no_show", "expired"] as const)(
    "refuses a %s booking",
    (status) => {
      expect(checkMove({ ...booking, status }, table)).toBe("not_movable");
    },
  );

  it("refuses a table from another branch even with override", () => {
    expect(checkMove(booking, { ...table, branchId: "br2" }, { allowAnySize: true })).toBe("other_branch");
  });

  it("reports the same table so callers can no-op", () => {
    expect(checkMove(booking, { ...table, id: "t1" })).toBe("same_table");
  });

  it("refuses inactive tables even with override", () => {
    expect(checkMove(booking, { ...table, isActive: false }, { allowAnySize: true })).toBe("inactive");
  });

  it("checks seat limits unless the host overrides", () => {
    expect(checkMove({ ...booking, partySize: 8 }, table)).toBe("does_not_fit");
    expect(checkMove({ ...booking, partySize: 1 }, table)).toBe("does_not_fit");
    expect(checkMove({ ...booking, partySize: 8 }, table, { allowAnySize: true })).toBeNull();
  });

  it("allows a booking without a table to get one", () => {
    expect(checkMove({ ...booking, tableId: null }, table)).toBeNull();
  });
});
