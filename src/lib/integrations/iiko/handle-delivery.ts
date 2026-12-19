import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";
import { applyClosedBill } from "./close-bill";
import { parseClosedBillEvents } from "./events";
import { iikoLog } from "./log";
import { isAuthorizedIikoDelivery } from "./webhook-auth";

type Database = NodePgDatabase<typeof schema>;

export interface DeliveryResult {
  /** Closed-bill events parsed from the body. */
  closedBills: number;
  /** Events whose org authorized against the header. */
  authorized: number;
  /** Bills whose total was written now (not a retry). */
  recorded: number;
  /** Bookings moved to clearing. */
  movedToClearing: number;
}

/**
 * Process one webhook body (SPEC 11.2): parse the closed-bill events, check the
 * delivery's Authorization header against each integration's stored secret, and
 * apply the authorized ones. Authorization is per organization because iiko
 * sends one `authToken` per venue. Everything here is idempotent, so the caller
 * can run it after responding 200 and iiko may safely retry.
 */
export async function handleIikoDelivery(
  db: Database,
  body: unknown,
  authHeader: string | null,
  now: Date = new Date(),
): Promise<DeliveryResult> {
  const events = parseClosedBillEvents(body);
  const result: DeliveryResult = { closedBills: events.length, authorized: 0, recorded: 0, movedToClearing: 0 };
  if (events.length === 0) return result;

  // One secret lookup per organization, then apply that org's events.
  const secretByOrg = new Map<string, string | null>();
  for (const event of events) {
    if (!secretByOrg.has(event.organizationId)) {
      const [row] = await db
        .select({ secret: schema.integrations.webhookSecret })
        .from(schema.integrations)
        .where(
          and(
            eq(schema.integrations.provider, "iiko"),
            eq(schema.integrations.organizationId, event.organizationId),
          ),
        )
        .limit(1);
      secretByOrg.set(event.organizationId, row?.secret ?? null);
    }
    if (!isAuthorizedIikoDelivery(authHeader, secretByOrg.get(event.organizationId))) {
      iikoLog.info("delivery_unauthorized", { org: event.organizationId.slice(0, 8) });
      continue;
    }
    result.authorized++;
    const applied = await applyClosedBill(db, event, now);
    if (applied.recorded) result.recorded++;
    if (applied.movedToClearing) result.movedToClearing++;
  }
  return result;
}
