import { db } from "@/db/client";
import { cleanupExpired } from "@/lib/jobs/cleanup";
import { closeStaleBookings } from "@/lib/jobs/close-bookings";
import { isAuthorizedCronRequest } from "@/lib/jobs/cron-auth";
import { markNoShows } from "@/lib/jobs/no-shows";
import { runSteps, stepsResponse } from "@/lib/jobs/run-steps";

/**
 * Daily job at 04:00 Asia/Tashkent (23:00 UTC), run by the cron container
 * (deploy/cron/root), which sends `Authorization: Bearer $CRON_SECRET`.
 */
export const maxDuration = 60;

async function handle(request: Request): Promise<Response> {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const now = new Date();
  const report = await runSteps({
    noShows: async () => ({ marked: await markNoShows(db, now) }),
    closeStale: async () => {
      const { done, failed } = await closeStaleBookings(db, now);
      return { closed: done, failed };
    },
    cleanup: async () => ({ ...(await cleanupExpired(db, now)) }),
  });
  return stepsResponse(report);
}

export const GET = handle;
export const POST = handle;
