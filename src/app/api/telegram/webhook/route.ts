import { after } from "next/server";
import { db } from "@/db/client";
import { processDueNotifications } from "@/lib/notifications/dispatcher";
import { createTelegramSender } from "@/lib/notifications/telegram-sender";
import { createBotApi } from "@/lib/telegram/bot-api";
import { handleUpdate } from "@/lib/telegram/bot/handle-update";
import { botLog } from "@/lib/telegram/bot/log";
import { parseUpdate } from "@/lib/telegram/bot/update";
import { isAuthorizedWebhook, SECRET_HEADER } from "@/lib/telegram/bot/webhook-auth";

/**
 * POST /api/telegram/webhook — Telegram bot updates (scripts/telegram-setup.ts
 * registers it with the secret token and allowed_updates message,
 * callback_query).
 *
 * Bad secret -> 401. Everything else -> 200, even on errors: Telegram retries
 * non-2xx responses, and replaying a half-handled update helps nobody. Errors
 * are logged without update contents.
 */
export const maxDuration = 30;

/** Messages queued by this update (staff alert, guest confirmation) go out now instead of on the next cron tick. */
const DISPATCH_BATCH = 10;

const ok = () => Response.json({ ok: true });

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorizedWebhook(request.headers.get(SECRET_HEADER), process.env.TELEGRAM_WEBHOOK_SECRET)) {
    return Response.json({ ok: false }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return ok();
  }
  const update = parseUpdate(body);
  if (!update) {
    botLog.info("unparsed_update");
    return ok();
  }

  try {
    const bot = createBotApi();
    const outcome = await handleUpdate(
      { db, bot, siteUrl: process.env.NEXT_PUBLIC_SITE_URL, now: () => new Date() },
      update,
    );
    if (outcome !== "ignored") {
      after(async () => {
        try {
          await processDueNotifications(db, createTelegramSender(bot), new Date(), DISPATCH_BATCH);
        } catch (error) {
          botLog.error("dispatch_after_update", error);
        }
      });
    }
  } catch (error) {
    botLog.error("handle_update", error);
  }
  return ok();
}
