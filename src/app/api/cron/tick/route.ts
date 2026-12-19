import { db } from "@/db/client";
import { completeClearingBookings } from "@/lib/jobs/close-bookings";
import { expirePendingHolds } from "@/lib/jobs/expire-holds";
import { isAuthorizedCronRequest } from "@/lib/jobs/cron-auth";
import { enqueueReminders } from "@/lib/jobs/reminders";
import { runSteps, stepsResponse } from "@/lib/jobs/run-steps";
import { processDueNotifications, type DispatchResult } from "@/lib/notifications/dispatcher";
import { createTelegramSender } from "@/lib/notifications/telegram-sender";
import { createBotApi } from "@/lib/telegram/bot-api";

/**
 * Frequent jobs, called every 5 minutes by GitHub Actions
 * (.github/workflows/cron.yml) with `Authorization: Bearer $CRON_SECRET`.
 * Node.js runtime (the default; Cache Components forbids a `runtime` export).
 */
export const maxDuration = 60;

const BATCH_SIZE = 50;
const MAX_BATCHES = 4;

async function dispatchAll(now: Date): Promise<DispatchResult> {
  const sender = createTelegramSender(createBotApi());
  const total: DispatchResult = { claimed: 0, sent: 0, retried: 0, failed: 0, deferred: 0 };
  for (let batch = 0; batch < MAX_BATCHES; batch++) {
    const r = await processDueNotifications(db, sender, now, BATCH_SIZE);
    total.claimed += r.claimed;
    total.sent += r.sent;
    total.retried += r.retried;
    total.failed += r.failed;
    total.deferred += r.deferred;
    if (r.claimed < BATCH_SIZE || r.deferred > 0) break;
  }
  return { ...total };
}

async function handle(request: Request): Promise<Response> {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const report = await runSteps({
    expireHolds: async () => ({ expired: await expirePendingHolds(db, now) }),
    completeClearing: async () => {
      const { done, failed } = await completeClearingBookings(db, now);
      return { completed: done, failed };
    },
    reminders: async () => ({ queued: await enqueueReminders(db, now) }),
    // Runs last so reminders queued above go out in the same tick.
    notifications: async () => ({ ...(await dispatchAll(new Date())) }),
  });
  return stepsResponse(report);
}

export const GET = handle;
export const POST = handle;
