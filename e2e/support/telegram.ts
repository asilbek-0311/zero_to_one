import { expect, type APIRequestContext } from "@playwright/test";
import type { RecordedCall } from "../fake-telegram";
import { e2eEnv } from "./env";

const env = () => e2eEnv();

/** Unique per call, so parallel tests and repeated runs never share a Telegram user. */
export function randomTelegramId(): number {
  return 1_000_000_000 + Math.floor(Math.random() * 1_000_000_000);
}

/** A unique Uzbek mobile number (+998 9x ...), so users.phone never collides. */
export function randomPhone(): string {
  const tail = String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
  return `+9989${tail}`.slice(0, 13);
}

export interface FakeUser {
  id: number;
  phone: string;
  firstName: string;
}

export function newGuest(): FakeUser {
  const id = randomTelegramId();
  return { id, phone: randomPhone(), firstName: `E2E${id % 100000}` };
}

// ---- the fake Bot API (what the bot sent) ------------------------------------

export async function recordedCalls(request: APIRequestContext): Promise<RecordedCall[]> {
  const response = await request.get(`${env().fakeTelegramUrl}/__calls`);
  expect(response.ok()).toBe(true);
  return (await response.json()) as RecordedCall[];
}

export interface SentMessage {
  chatId: number;
  text: string;
  messageId: number;
  /** Callback data of every inline button, in order. */
  callbackData: string[];
}

function toSent(call: RecordedCall): SentMessage {
  const markup = call.params.reply_markup as { inline_keyboard?: { callback_data?: string }[][] } | undefined;
  const callbackData = (markup?.inline_keyboard ?? []).flat().flatMap((b) => (b.callback_data ? [b.callback_data] : []));
  return { chatId: Number(call.params.chat_id), text: String(call.params.text ?? ""), messageId: call.messageId ?? 0, callbackData };
}

/** Messages the bot sent (sendMessage) to a chat that match `predicate`, oldest first. */
export async function sentMessages(
  request: APIRequestContext,
  chatId: number,
  predicate: (message: SentMessage) => boolean = () => true,
): Promise<SentMessage[]> {
  const calls = await recordedCalls(request);
  return calls
    .filter((c) => c.method === "sendMessage" && Number(c.params.chat_id) === chatId)
    .map(toSent)
    .filter(predicate);
}

/** Wait until the bot has sent a matching message, and return the latest one. */
export async function waitForMessage(
  request: APIRequestContext,
  chatId: number,
  predicate: (message: SentMessage) => boolean,
  description: string,
): Promise<SentMessage> {
  let found: SentMessage | undefined;
  await expect
    .poll(
      async () => {
        found = (await sentMessages(request, chatId, predicate)).at(-1);
        return found !== undefined;
      },
      { message: `bot message: ${description}`, timeout: 20_000 },
    )
    .toBe(true);
  return found as SentMessage;
}

// ---- simulating Telegram -> the webhook --------------------------------------

let updateId = Date.now() % 1_000_000_000;

async function post(request: APIRequestContext, update: Record<string, unknown>): Promise<void> {
  const { webhookSecret, baseURL } = env();
  const response = await request.post(`${baseURL}/api/telegram/webhook`, {
    headers: { "x-telegram-bot-api-secret-token": webhookSecret },
    data: { update_id: ++updateId, ...update },
  });
  expect(response.status(), "webhook accepts the update").toBe(200);
}

const from = (user: FakeUser) => ({ id: user.id, is_bot: false, first_name: user.firstName, language_code: "ru" });
const privateChat = (user: FakeUser) => ({ id: user.id, type: "private" });
const now = () => Math.floor(Date.now() / 1000);

/** The guest taps the deep link: `/start bk_<token>`. */
export function sendStart(request: APIRequestContext, user: FakeUser, payload: string) {
  return post(request, {
    message: { message_id: 1, from: from(user), chat: privateChat(user), date: now(), text: `/start ${payload}` },
  });
}

/** The guest taps "Share phone number" (their own contact: contact.user_id = from.id). */
export function sendContact(request: APIRequestContext, user: FakeUser) {
  return post(request, {
    message: {
      message_id: 2,
      from: from(user),
      chat: privateChat(user),
      date: now(),
      contact: { phone_number: user.phone, first_name: user.firstName, user_id: user.id },
    },
  });
}

/** A button press on a bot message (private chat, or the staff group when chatId is negative). */
export function pressButton(
  request: APIRequestContext,
  user: FakeUser,
  options: { data: string; chatId: number; messageId: number; messageText: string },
) {
  return post(request, {
    callback_query: {
      id: `e2e-${++updateId}`,
      from: from(user),
      data: options.data,
      message: {
        message_id: options.messageId,
        chat: { id: options.chatId, type: options.chatId < 0 ? "supergroup" : "private" },
        text: options.messageText,
      },
    },
  });
}

export function staffChatId(): number {
  return Number(env().staffChatId);
}
