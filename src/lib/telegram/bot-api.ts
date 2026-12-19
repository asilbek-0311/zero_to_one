/**
 * Minimal typed Telegram Bot API client over fetch (no grammY).
 *
 * The bot token is part of every request URL, so neither the token nor a full
 * URL ever appears in an error message, a log line or an error `cause`.
 */

const DEFAULT_API_BASE = "https://api.telegram.org";
const REQUEST_TIMEOUT_MS = 10_000;

export type ChatId = number | string;
export type ParseMode = "HTML" | "MarkdownV2";

export interface InlineKeyboardButton {
  text: string;
  callback_data?: string;
  url?: string;
  /** Opens the Mini App. Telegram accepts only https URLs. */
  web_app?: { url: string };
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export interface KeyboardButton {
  text: string;
  request_contact?: boolean;
}

export interface ReplyKeyboardMarkup {
  keyboard: KeyboardButton[][];
  resize_keyboard?: boolean;
  one_time_keyboard?: boolean;
}

export interface ReplyKeyboardRemove {
  remove_keyboard: true;
}

export type ReplyMarkup = InlineKeyboardMarkup | ReplyKeyboardMarkup | ReplyKeyboardRemove;

export interface SendMessageOptions {
  replyMarkup?: ReplyMarkup;
  parseMode?: ParseMode;
  disableLinkPreview?: boolean;
}

export interface EditMessageTextOptions {
  replyMarkup?: InlineKeyboardMarkup;
  parseMode?: ParseMode;
}

export interface AnswerCallbackQueryOptions {
  text?: string;
  showAlert?: boolean;
}

export interface SetWebhookOptions {
  url: string;
  secretToken?: string;
  allowedUpdates?: string[];
  dropPendingUpdates?: boolean;
}

/** The subset of Telegram's Message object we read. */
export interface TelegramMessage {
  message_id: number;
  chat: { id: number; type: string };
  date: number;
  text?: string;
}

interface TelegramResponse<T> {
  ok: boolean;
  result?: T;
  error_code?: number;
  description?: string;
  parameters?: { retry_after?: number; migrate_to_chat_id?: number };
}

/** Telegram answered with `ok: false`. */
export class TelegramApiError extends Error {
  constructor(
    readonly method: string,
    readonly errorCode: number,
    readonly description: string,
  ) {
    super(`Telegram ${method} failed (${errorCode}): ${description}`);
    this.name = "TelegramApiError";
  }
}

/** HTTP 429: wait `retryAfterSeconds` before calling again. */
export class TelegramRateLimitError extends TelegramApiError {
  constructor(
    method: string,
    description: string,
    readonly retryAfterSeconds: number,
  ) {
    super(method, 429, description);
    this.name = "TelegramRateLimitError";
  }
}

/** Telegram could not be reached (DNS, timeout, reset). Safe to retry. */
export class TelegramNetworkError extends Error {
  constructor(readonly method: string, reason: string) {
    super(`Telegram ${method} request failed: ${reason}`);
    this.name = "TelegramNetworkError";
  }
}

export class MissingBotTokenError extends Error {
  constructor() {
    super("TELEGRAM_BOT_TOKEN is not set");
    this.name = "MissingBotTokenError";
  }
}

export interface BotApiConfig {
  /** Defaults to process.env.TELEGRAM_BOT_TOKEN. */
  token?: string;
  /** Injected in tests. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface BotApi {
  sendMessage(chatId: ChatId, text: string, options?: SendMessageOptions): Promise<TelegramMessage>;
  editMessageText(
    chatId: ChatId,
    messageId: number,
    text: string,
    options?: EditMessageTextOptions,
  ): Promise<TelegramMessage | true>;
  answerCallbackQuery(callbackQueryId: string, options?: AnswerCallbackQueryOptions): Promise<true>;
  setWebhook(options: SetWebhookOptions): Promise<true>;
}

function resolveToken(token: string | undefined): string {
  const value = token ?? process.env.TELEGRAM_BOT_TOKEN;
  if (!value) throw new MissingBotTokenError();
  return value;
}

/** Drop undefined fields so Telegram does not see `"key": null`. */
function compact(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined));
}

function networkReason(error: unknown): string {
  if (error instanceof Error && error.name === "TimeoutError") return "timeout";
  if (error instanceof Error && error.name === "AbortError") return "aborted";
  // Never pass through the message or cause: they can contain the request URL.
  return error instanceof Error ? error.name : "unknown error";
}

export function createBotApi(config: BotApiConfig = {}): BotApi {
  const token = resolveToken(config.token);
  const fetchImpl = config.fetch ?? fetch;
  const timeoutMs = config.timeoutMs ?? REQUEST_TIMEOUT_MS;
  // TELEGRAM_API_BASE points the E2E suite at a local fake; unset in production.
  const apiBase = (process.env.TELEGRAM_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, "");

  async function call<T>(method: string, params: Record<string, unknown>): Promise<T> {
    let response: Response;
    try {
      response = await fetchImpl(`${apiBase}/bot${token}/${method}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(compact(params)),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new TelegramNetworkError(method, networkReason(error));
    }

    let body: TelegramResponse<T>;
    try {
      body = (await response.json()) as TelegramResponse<T>;
    } catch {
      throw new TelegramApiError(method, response.status, "non-JSON response");
    }

    if (body.ok && body.result !== undefined) return body.result;
    const code = body.error_code ?? response.status;
    const description = body.description ?? "unknown error";
    const retryAfter = body.parameters?.retry_after;
    if (code === 429) throw new TelegramRateLimitError(method, description, retryAfter ?? 1);
    throw new TelegramApiError(method, code, description);
  }

  return {
    sendMessage: (chatId, text, options = {}) =>
      call<TelegramMessage>("sendMessage", {
        chat_id: chatId,
        text,
        parse_mode: options.parseMode,
        reply_markup: options.replyMarkup,
        link_preview_options: options.disableLinkPreview ? { is_disabled: true } : undefined,
      }),
    editMessageText: (chatId, messageId, text, options = {}) =>
      call<TelegramMessage | true>("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: options.parseMode,
        reply_markup: options.replyMarkup,
      }),
    answerCallbackQuery: (callbackQueryId, options = {}) =>
      call<true>("answerCallbackQuery", {
        callback_query_id: callbackQueryId,
        text: options.text,
        show_alert: options.showAlert,
      }),
    setWebhook: (options) =>
      call<true>("setWebhook", {
        url: options.url,
        secret_token: options.secretToken,
        allowed_updates: options.allowedUpdates,
        drop_pending_updates: options.dropPendingUpdates,
      }),
  };
}
