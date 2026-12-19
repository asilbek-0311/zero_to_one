import { addMinutes } from "date-fns";
import { and, eq, gt, inArray, isNotNull, lt } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { BLOCKING_STATUSES, type BookingStatus } from "@/db/schema/enums";
import { suggestTable, tableFits, type Block } from "@/lib/availability/slots";
import { durationForParty, resolveBookingSettings } from "@/lib/booking-settings";

type Database = NodePgDatabase<typeof schema>;
/** The query surface shared by the database and a transaction. */
type Executor = Pick<Database, "select" | "insert" | "update">;
type Booking = typeof schema.bookings.$inferSelect;
type BookingSource = Booking["source"];

export class NoTableAvailableError extends Error {
  constructor() {
    super("No free table fits this party at this time");
    this.name = "NoTableAvailableError";
  }
}

export class TableTakenError extends Error {
  constructor() {
    super("This table was just taken for an overlapping time");
    this.name = "TableTakenError";
  }
}

export class TableDoesNotFitError extends Error {
  constructor() {
    super("This table does not fit the party or is inactive");
    this.name = "TableDoesNotFitError";
  }
}

export interface CreateBookingInput {
  branchId: string;
  partySize: number;
  startsAt: Date;
  status: Extract<BookingStatus, "pending" | "requested" | "confirmed" | "seated">;
  source: BookingSource;
  /** Campaign that brought the guest ("instagram"), when known. */
  cameFrom?: string | null;
  /** Omit to let the engine pick the best free table. */
  tableId?: string;
  guestId?: string;
  guestName?: string;
  occasion?: string;
  note?: string;
  /** Override the visit length (walk-ins, host edits). */
  durationMinutes?: number;
  /** Hosts may ignore seat limits (SPEC 6.5); table overlap is never allowed (F7). */
  allowAnySize?: boolean;
  createdByUserId?: string;
  now?: Date;
}

const EXCLUSION_VIOLATION = "23P01";
const MAX_AUTO_PICK_ATTEMPTS = 3;

function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (typeof current === "object" && "code" in current && typeof current.code === "string") return current.code;
    current = typeof current === "object" && "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

/**
 * Create a booking that holds a table. Safe under concurrency: the database
 * exclusion constraint is the final judge; when it rejects an auto-picked
 * table we pick again (a parallel request took it first).
 */
export async function createBooking(db: Database, input: CreateBookingInput): Promise<Booking> {
  const attempts = input.tableId ? 1 : MAX_AUTO_PICK_ATTEMPTS;
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.transaction((tx) => insertBooking(tx, input));
    } catch (error) {
      if (pgErrorCode(error) !== EXCLUSION_VIOLATION) throw error;
      if (attempt >= attempts) throw input.tableId ? new TableTakenError() : new NoTableAvailableError();
    }
  }
}

async function insertBooking(tx: Executor, input: CreateBookingInput): Promise<Booking> {
  const now = input.now ?? new Date();
  const [branch] = await tx
    .select({ id: schema.branches.id, bookingSettings: schema.branches.bookingSettings })
    .from(schema.branches)
    .where(eq(schema.branches.id, input.branchId));
  if (!branch) throw new Error(`Branch ${input.branchId} not found`);

  const settings = resolveBookingSettings(branch.bookingSettings);
  const duration = input.durationMinutes ?? durationForParty(settings, input.partySize);
  const endsAt = addMinutes(input.startsAt, duration);
  const blockedUntil = addMinutes(endsAt, settings.bufferMinutes);

  await releaseExpiredHolds(tx, input.branchId, now);

  const tableId = await chooseTable(tx, input, blockedUntil);
  const expiresAt = input.status === "pending" ? addMinutes(now, settings.holdMinutes) : null;

  const [booking] = await tx
    .insert(schema.bookings)
    .values({
      branchId: input.branchId,
      tableId,
      partySize: input.partySize,
      startsAt: input.startsAt,
      endsAt,
      blockedUntil,
      status: input.status,
      source: input.source,
      cameFrom: input.cameFrom,
      guestId: input.guestId,
      guestName: input.guestName,
      occasion: input.occasion,
      note: input.note,
      expiresAt,
      seatedAt: input.status === "seated" ? now : null,
      createdByUserId: input.createdByUserId,
    })
    .returning();

  await tx.insert(schema.bookingEvents).values({
    bookingId: booking.id,
    type: "created",
    toStatus: booking.status,
    actorUserId: input.createdByUserId,
    meta: { source: input.source, tableId },
  });
  return booking;
}

/** Drafts past their hold stop blocking tables (also swept by cron). */
async function releaseExpiredHolds(tx: Executor, branchId: string, now: Date): Promise<void> {
  await tx
    .update(schema.bookings)
    .set({ status: "expired" })
    .where(
      and(
        eq(schema.bookings.branchId, branchId),
        eq(schema.bookings.status, "pending"),
        lt(schema.bookings.expiresAt, now),
      ),
    );
}

async function chooseTable(tx: Executor, input: CreateBookingInput, blockedUntil: Date): Promise<string> {
  const tables = await tx
    .select({
      id: schema.diningTables.id,
      label: schema.diningTables.label,
      seatsMin: schema.diningTables.seatsMin,
      seatsMax: schema.diningTables.seatsMax,
      isActive: schema.diningTables.isActive,
    })
    .from(schema.diningTables)
    .where(eq(schema.diningTables.branchId, input.branchId));

  if (input.tableId) {
    const table = tables.find((t) => t.id === input.tableId);
    if (!table) throw new TableDoesNotFitError();
    if (!input.allowAnySize && !tableFits(table, input.partySize)) throw new TableDoesNotFitError();
    return table.id; // overlap is checked by the exclusion constraint
  }

  const blocks: Block[] = await tx
    .select({
      tableId: schema.bookings.tableId,
      startsAt: schema.bookings.startsAt,
      blockedUntil: schema.bookings.blockedUntil,
    })
    .from(schema.bookings)
    .where(
      and(
        eq(schema.bookings.branchId, input.branchId),
        isNotNull(schema.bookings.tableId),
        inArray(schema.bookings.status, [...BLOCKING_STATUSES]),
        lt(schema.bookings.startsAt, blockedUntil),
        gt(schema.bookings.blockedUntil, input.startsAt),
      ),
    )
    .then((rows) => rows.map((r) => ({ ...r, tableId: r.tableId as string })));

  const best = suggestTable({ tables, party: input.partySize, startsAt: input.startsAt, blockedUntil, blocks });
  if (!best) throw new NoTableAvailableError();
  return best.id;
}
