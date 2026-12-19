import { describe, expect, it } from "vitest";
import { extractClosedBill, parseClosedBillEvents, TABLE_ORDER_UPDATE } from "./events";

/**
 * NOTE: the TableOrderUpdate payload is an UNVERIFIED guess (see events.ts).
 * These fixtures encode our current assumptions; when the sandbox shows the real
 * shape, update events.ts and these tests together.
 */
function closedEvent(over: Record<string, unknown> = {}) {
  return {
    eventType: TABLE_ORDER_UPDATE,
    eventTime: "2027-01-15 12:00:00.000",
    organizationId: "org-1",
    eventInfo: {
      id: "order-9",
      organizationId: "org-1",
      order: { status: "Closed", sum: 240000, tableIds: ["iiko-table-7"] },
      ...over,
    },
  };
}

describe("parseClosedBillEvents", () => {
  it("extracts a closed bill: org, table, total, order id", () => {
    const [bill] = parseClosedBillEvents([closedEvent()]);
    expect(bill).toEqual({
      organizationId: "org-1",
      tableIds: ["iiko-table-7"],
      totalUzs: 240000,
      orderId: "order-9",
      eventTime: "2027-01-15 12:00:00.000",
    });
  });

  it("treats Paid like Closed", () => {
    const [bill] = parseClosedBillEvents([closedEvent({ order: { status: "Paid", sum: 100, tableId: "t" } })]);
    expect(bill?.totalUzs).toBe(100);
    expect(bill?.tableIds).toEqual(["t"]);
  });

  it("ignores an open order (not a closed status)", () => {
    expect(parseClosedBillEvents([closedEvent({ order: { status: "New", sum: 5, tableIds: ["t"] } })])).toEqual([]);
  });

  it("ignores other event types", () => {
    const other = { ...closedEvent(), eventType: "DeliveryOrderUpdate" };
    expect(parseClosedBillEvents([other])).toEqual([]);
  });

  it("ignores a closed order with no total or no table", () => {
    expect(parseClosedBillEvents([closedEvent({ order: { status: "Closed", tableIds: ["t"] } })])).toEqual([]);
    expect(parseClosedBillEvents([closedEvent({ order: { status: "Closed", sum: 10 } })])).toEqual([]);
  });

  it("reads tables from a tables[].id array", () => {
    const [bill] = parseClosedBillEvents([
      closedEvent({ order: { status: "Closed", sum: 1, tables: [{ id: "a" }, { id: "b" }] } }),
    ]);
    expect(bill?.tableIds).toEqual(["a", "b"]);
  });

  it("handles a single object body and junk input", () => {
    expect(parseClosedBillEvents(closedEvent())).toHaveLength(1);
    expect(parseClosedBillEvents(null)).toEqual([]);
    expect(parseClosedBillEvents([{}, 1, "x"])).toEqual([]);
  });

  it("extractClosedBill returns null for a non-matching type", () => {
    expect(extractClosedBill("Nope", {})).toBeNull();
  });
});
