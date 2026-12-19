import "server-only";
import { after } from "next/server";
import { db } from "@/db/client";
import { createBotApi } from "@/lib/telegram/bot-api";
import { botLog } from "@/lib/telegram/bot/log";
import { processDueNotifications } from "./dispatcher";
import { createTelegramSender } from "./telegram-sender";

const DEFAULT_BATCH = 10;

/**
 * Flush queued Telegram notifications right after a Server Action or Route
 * Handler responds, instead of waiting up to 5 minutes for the cron tick.
 *
 * Uses Next.js `after()` so the user gets an instant response while Telegram
 * delivery runs in the same invocation. Safe when TELEGRAM_BOT_TOKEN is unset
 * or when called outside a request scope (e.g. scripts/tests).
 */
export function scheduleNotificationDispatch(batch = DEFAULT_BATCH): void {
  if (!process.env.TELEGRAM_BOT_TOKEN) return;

  const flush = async () => {
    try {
      const bot = createBotApi();
      await processDueNotifications(db, createTelegramSender(bot), new Date(), batch);
    } catch (error) {
      botLog.error("dispatch_after_action", error);
    }
  };

  try {
    after(flush);
  } catch {
    // Outside a Next.js request lifecycle (e.g. unit/DB tests): skip silently;
    // the notification remains queued for the cron tick.
  }
}
