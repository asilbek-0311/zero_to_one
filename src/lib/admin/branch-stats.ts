import { deriveTableStatus } from "./floor-state";
import type { AdminBookingStatus } from "./types";

export interface BranchLiveStats {
  /** Pending online requests awaiting staff confirmation. */
  requests: number;
  /** Parties currently seated. */
  seated: number;
  /** Guests currently seated. */
  seatedGuests: number;
  /** Active tables currently free. */
  freeTables: number;
  /** Total active tables. */
  totalTables: number;
}

export interface StatTable {
  id: string;
  isActive: boolean;
}

export interface StatBooking {
  id: string;
  tableId: string | null;
  partySize: number;
  startsAt: number;
  endsAt: number;
  blockedUntil: number;
  status: AdminBookingStatus;
}

/** Pure summary of one branch's live state for the `/admin` branch picker. */
export function summarizeBranchStats(
  tables: readonly StatTable[],
  bookings: readonly StatBooking[],
  now: number,
): BranchLiveStats {
  const activeTables = tables.filter((t) => t.isActive);
  let freeTables = 0;
  for (const table of activeTables) {
    if (deriveTableStatus(table.id, bookings, now, now).state === "free") freeTables++;
  }

  let requests = 0;
  let seated = 0;
  let seatedGuests = 0;
  for (const b of bookings) {
    if (b.status === "requested" && b.blockedUntil > now) requests++;
    if (b.status === "seated") {
      seated++;
      seatedGuests += b.partySize;
    }
  }

  return {
    requests,
    seated,
    seatedGuests,
    freeTables,
    totalTables: activeTables.length,
  };
}
