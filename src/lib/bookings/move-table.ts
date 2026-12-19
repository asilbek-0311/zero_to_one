import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import type { BookingStatus } from "@/db/schema/enums";
import { TableDoesNotFitError, TableTakenError } from "./create";
import { BookingNotFoundError } from "./transition";

type Database = NodePgDatabase<typeof schema>;
type Booking = typeof schema.bookings.$inferSelect;

/** Statuses whose table a host may change. Clearing parties are leaving anyway. */
export const MOVABLE_STATUSES: readonly BookingStatus[] = ["pending", "requested", "confirmed", "seated"];

export class BookingNotMovableError extends Error {
  constructor(readonly status: BookingStatus) {
    super(`A ${status} booking cannot change table`);
    this.name = "BookingNotMovableError";
  }
}

export interface MoveTableInput {
  bookingId: string;
  toTableId: string;
  /** Staff member making the move (audit trail). */
  actorUserId?: string;
  /** Host override (SPEC 6.5, F7): ignore seat limits. Overlaps are never allowed. */
  allowAnySize?: boolean;
}

export interface MoveCheckBooking {
  branchId: string;
  tableId: string | null;
  status: BookingStatus;
  partySize: number;
}

export interface MoveCheckTable {
  id: string;
  branchId: string;
  seatsMin: number;
  seatsMax: number;
  isActive: boolean;
}

export type MoveProblem = "not_movable" | "same_table" | "other_branch" | "inactive" | "does_not_fit";

/**
 * Pure checks before a move. Overlap with other bookings is left to the
 * database exclusion constraint, the only race-free judge.
 */
export function checkMove(
  booking: MoveCheckBooking,
  table: MoveCheckTable,
  { allowAnySize = false }: { allowAnySize?: boolean } = {},
): MoveProblem | null {
  if (!MOVABLE_STATUSES.includes(booking.status)) return "not_movable";
  if (table.branchId !== booking.branchId) return "other_branch";
  if (booking.tableId === table.id) return "same_table";
  if (!table.isActive) return "inactive";
  if (!allowAnySize && (booking.partySize < table.seatsMin || booking.partySize > table.seatsMax)) {
    return "does_not_fit";
  }
  return null;
}

const EXCLUSION_VIOLATION = "23P01";

function pgErrorCode(error: unknown): string | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (typeof current === "object" && "code" in current && typeof current.code === "string") return current.code;
    current = typeof current === "object" && "cause" in current ? current.cause : undefined;
  }
  return undefined;
}

/**
 * Move a booking to another table of the same branch, keeping its times.
 * Runs in one transaction with the booking row locked. Throws
 * BookingNotFoundError, BookingNotMovableError, TableDoesNotFitError (other
 * branch, inactive, or seat limits without override) or TableTakenError
 * (the target overlaps another blocking booking).
 * Moving to the table it already has returns the booking unchanged.
 */
export async function moveBookingTable(db: Database, input: MoveTableInput): Promise<Booking> {
  try {
    return await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(schema.bookings)
        .where(eq(schema.bookings.id, input.bookingId))
        .for("update");
      if (!booking) throw new BookingNotFoundError(input.bookingId);

      const [table] = await tx
        .select({
          id: schema.diningTables.id,
          branchId: schema.diningTables.branchId,
          seatsMin: schema.diningTables.seatsMin,
          seatsMax: schema.diningTables.seatsMax,
          isActive: schema.diningTables.isActive,
        })
        .from(schema.diningTables)
        .where(and(eq(schema.diningTables.id, input.toTableId), eq(schema.diningTables.branchId, booking.branchId)));
      if (!table) throw new TableDoesNotFitError();

      const problem = checkMove(booking, table, { allowAnySize: input.allowAnySize });
      if (problem === "same_table") return booking;
      if (problem === "not_movable") throw new BookingNotMovableError(booking.status);
      if (problem) throw new TableDoesNotFitError();

      const [moved] = await tx
        .update(schema.bookings)
        .set({ tableId: table.id })
        .where(eq(schema.bookings.id, booking.id))
        .returning();

      await tx.insert(schema.bookingEvents).values({
        bookingId: booking.id,
        type: "table_moved",
        actorUserId: input.actorUserId,
        meta: {
          fromTableId: booking.tableId,
          toTableId: table.id,
          ...(input.allowAnySize ? { override: true } : {}),
        },
      });
      return moved;
    });
  } catch (error) {
    if (pgErrorCode(error) === EXCLUSION_VIOLATION) throw new TableTakenError();
    throw error;
  }
}
