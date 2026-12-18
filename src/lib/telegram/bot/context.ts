import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { toMessageLocale } from "@/lib/bookings/transition";
import { localeFromLanguageCode, upsertTelegramUser } from "@/lib/auth/users";
import type { User } from "@/lib/auth/types";
import type { MessageLocale } from "@/lib/notifications/payload";
import {
  TelegramApiError,
  type BotApi,
  type ChatId,
  type InlineKeyboardMarkup,
  type ReplyMarkup,
} from "@/lib/telegram/bot-api";
import { botLog } from "./log";
import type { TelegramUser } from "./update";

export type Database = NodePgDatabase<typeof schema>;

/** Everything a handler needs; injected so tests can pass fakes. */
export interface BotDeps {
  db: Database;
  bot: BotApi;
  /** NEXT_PUBLIC_SITE_URL, linked from welcome messages. */
  siteUrl?: string;
  now: () => Date;
}

export function upsertSender(deps: BotDeps, from: TelegramUser): Promise<User> {
  return upsertTelegramUser(deps.db, {
    telegramId: from.id,
    firstName: from.first_name,
    lastName: from.last_name,
    username: from.username,
    languageCode: from.language_code,
  });
}

export function userLocale(user: Pick<User, "locale">): MessageLocale {
  return toMessageLocale(user.locale);
}

/** Locale for someone who may not have an account (staff pressing a button). */
export function senderLocale(from: TelegramUser): MessageLocale {
  return toMessageLocale(localeFromLanguageCode(from.language_code));
}

export function displayName(from: TelegramUser): string {
  if (from.username) return `@${from.username}`;
  return [from.first_name, from.last_name].filter(Boolean).join(" ") || String(from.id);
}

export function sendHtml(deps: BotDeps, chatId: ChatId, text: string, replyMarkup?: ReplyMarkup) {
  return deps.bot.sendMessage(chatId, text, { parseMode: "HTML", replyMarkup, disableLinkPreview: true });
}

/**
 * Edit a message the bot sent earlier. Telegram rejects edits to old or
 * unchanged messages with a 400; that is not worth failing the update over.
 */
export async function editHtml(
  deps: BotDeps,
  chatId: ChatId,
  messageId: number,
  text: string,
  replyMarkup?: InlineKeyboardMarkup,
): Promise<void> {
  try {
    await deps.bot.editMessageText(chatId, messageId, text, { parseMode: "HTML", replyMarkup });
  } catch (error) {
    if (error instanceof TelegramApiError && error.errorCode === 400) {
      botLog.warn("edit_message", error);
      return;
    }
    throw error;
  }
}

/** Answer a callback query (stops the button spinner). Never throws: answers expire after ~15 s. */
export async function answer(deps: BotDeps, callbackQueryId: string, text?: string, showAlert = false): Promise<void> {
  try {
    await deps.bot.answerCallbackQuery(callbackQueryId, { text, showAlert });
  } catch (error) {
    botLog.warn("answer_callback", error);
  }
}

export function inlineRow(...buttons: [text: string, data: string][]): InlineKeyboardMarkup {
  return { inline_keyboard: [buttons.map(([text, callback_data]) => ({ text, callback_data }))] };
}
