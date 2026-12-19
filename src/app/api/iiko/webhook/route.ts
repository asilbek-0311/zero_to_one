import { after } from "next/server";
import { db } from "@/db/client";
import { handleIikoDelivery } from "@/lib/integrations/iiko/handle-delivery";
import { iikoLog } from "@/lib/integrations/iiko/log";

/**
 * POST /api/iiko/webhook — iiko Cloud delivers closed-bill events here
 * (SPEC 11.2). Register this URL and a shared secret per organization with
 * `webhooks/update_settings` (see scripts/iiko-setup.ts).
 *
 * We always answer 200 within iiko's 3-second budget and do the work in
 * `after()`: iiko treats any non-2xx as an error and can block the URL after
 * enough of them, and the handler is idempotent so a retry is harmless. The
 * Authorization header is verified per organization inside the handler; a
 * forged or misconfigured delivery is dropped without effect. Node.js runtime
 * (Cache Components forbids a `runtime` export).
 */
export const maxDuration = 30;

const ok = () => Response.json({ ok: true });

export async function POST(request: Request): Promise<Response> {
  const authHeader = request.headers.get("authorization");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return ok();
  }

  after(async () => {
    try {
      const result = await handleIikoDelivery(db, body, authHeader);
      if (result.closedBills > 0) {
        iikoLog.info("delivery", {
          closedBills: result.closedBills,
          authorized: result.authorized,
          recorded: result.recorded,
          movedToClearing: result.movedToClearing,
        });
      }
    } catch (error) {
      iikoLog.error("delivery", error);
    }
  });

  return ok();
}
