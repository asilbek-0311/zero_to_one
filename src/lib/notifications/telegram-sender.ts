import type { BotApi } from "@/lib/telegram/bot-api";
import { PermanentSendError } from "./backoff";
import type { NotificationSender, OutboundMessage } from "./dispatcher";

/** Sends queued notifications through the Telegram bot. */
export function createTelegramSender(bot: BotApi): NotificationSender {
  return {
    async send(message: OutboundMessage): Promise<void> {
      if (message.channel !== "telegram") {
        throw new PermanentSendError(`Channel ${message.channel} is not supported yet`);
      }
      await bot.sendMessage(message.recipient, message.text, {
        parseMode: message.parseMode,
        replyMarkup: message.replyMarkup,
        disableLinkPreview: true,
      });
    },
  };
}
