/**
 * Parse iiko webhook deliveries into the one thing we act on: a closed dine-in
 * bill (SPEC 11.2).
 *
 * A delivery body is a JSON array of events, each with `eventType`, `eventTime`,
 * `organizationId`, `correlationId` and `eventInfo` (iiko webhook guide). A
 * closed bill arrives as `TableOrderUpdate`.
 *
 * ⚠️ UNVERIFIED CONTRACT: iiko documents the `TableOrderUpdate` event TYPE but
 * not its `eventInfo` PAYLOAD — the exact fields holding the order status, the
 * table id(s) and the bill total are not public. Everything in
 * {@link extractClosedBill} is a defensive best guess across the plausible
 * field names and MUST be checked against a real sandbox delivery before the
 * pilot. Keep the guessing confined to this file; the rest of the flow works
 * off the normalized {@link ClosedBillEvent}. Unrecognized shapes return
 * nothing rather than guessing a total.
 */

export const TABLE_ORDER_UPDATE = "TableOrderUpdate";

/**
 * Order statuses that mean "the guests have paid / the bill is closed".
 * iiko's exact strings for table service are not documented here — verify and
 * trim this set against the sandbox. Compared case-insensitively.
 */
export const CLOSED_ORDER_STATUSES: readonly string[] = ["Closed", "Paid", "Bill"];

export interface ClosedBillEvent {
  organizationId: string;
  /** iiko table ids the order sat on (usually one). */
  tableIds: string[];
  /** Bill total in UZS (iiko reports sums in the venue's currency). */
  totalUzs: number;
  /** iiko order id, for tracing and idempotency. */
  orderId?: string;
  eventTime?: string;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** Collect table ids from the shapes iiko might use: `tableIds`, `tableId`, or `tables[].id`. */
function readTableIds(order: Record<string, unknown>): string[] {
  const ids = new Set<string>();
  if (Array.isArray(order.tableIds)) for (const v of order.tableIds) if (str(v)) ids.add(str(v)!);
  if (str(order.tableId)) ids.add(str(order.tableId)!);
  if (Array.isArray(order.tables)) {
    for (const t of order.tables) {
      const id = str(asRecord(t).id) ?? str(t);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/**
 * Pull a {@link ClosedBillEvent} out of one event's `eventInfo`, or null if it
 * is not a recognizable closed bill. See the file header: field names here are
 * unverified guesses isolated on purpose.
 */
export function extractClosedBill(eventType: string, eventInfo: unknown, eventTime?: string): ClosedBillEvent | null {
  if (eventType !== TABLE_ORDER_UPDATE) return null;
  const info = asRecord(eventInfo);
  const order = asRecord(info.order);
  const organizationId = str(info.organizationId) ?? str(order.organizationId);
  if (!organizationId) return null;

  const status = str(order.status) ?? str(info.status) ?? str(order.orderStatus);
  const isClosed = status !== undefined && CLOSED_ORDER_STATUSES.some((s) => s.toLowerCase() === status.toLowerCase());
  if (!isClosed) return null;

  const totalUzs = num(order.sum) ?? num(order.totalSum) ?? num(info.sum);
  if (totalUzs === undefined) return null;

  const tableIds = readTableIds(order).length ? readTableIds(order) : readTableIds(info);
  if (tableIds.length === 0) return null;

  return {
    organizationId,
    tableIds,
    totalUzs,
    orderId: str(info.id) ?? str(order.id),
    eventTime,
  };
}

/** Parse a whole webhook body into every closed-bill event it carries. */
export function parseClosedBillEvents(body: unknown): ClosedBillEvent[] {
  const events = Array.isArray(body) ? body : [body];
  const out: ClosedBillEvent[] = [];
  for (const raw of events) {
    const event = asRecord(raw);
    const eventType = str(event.eventType);
    if (!eventType) continue;
    const closed = extractClosedBill(eventType, event.eventInfo, str(event.eventTime));
    if (closed) out.push(closed);
  }
  return out;
}
