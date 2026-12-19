import { z } from "zod";
import { parseStartPayload } from "@/lib/auth/link-tokens";
import { parseInvitePayload } from "@/lib/auth/staff-invites";
import { isWellFormedToken } from "@/lib/auth/tokens";
import { MINI_APP_START_PAYLOAD } from "@/lib/telegram/mini-app";

/**
 * The subset of a Telegram Update the bot reads. Unknown fields are dropped;
 * updates we do not handle (edited messages, joins, polls) parse with neither
 * `message` nor `callback_query` and are ignored.
 */
const userSchema = z.object({
  id: z.number().int().positive(),
  is_bot: z.boolean().optional(),
  first_name: z.string(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  language_code: z.string().optional(),
});

const chatSchema = z.object({
  id: z.number().int(),
  type: z.string(),
  title: z.string().optional(),
});

const contactSchema = z.object({
  phone_number: z.string().min(1).max(64),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  user_id: z.number().int().optional(),
});

const messageSchema = z.object({
  message_id: z.number().int(),
  from: userSchema.optional(),
  chat: chatSchema,
  date: z.number().int(),
  text: z.string().max(4096).optional(),
  contact: contactSchema.optional(),
});

const callbackQuerySchema = z.object({
  id: z.string().min(1),
  from: userSchema,
  // Absent for messages older than 48 hours ("inaccessible").
  message: z
    .object({ message_id: z.number().int(), chat: chatSchema, text: z.string().optional() })
    .optional(),
  data: z.string().max(64).optional(),
});

export const updateSchema = z.object({
  update_id: z.number().int(),
  message: messageSchema.optional(),
  callback_query: callbackQuerySchema.optional(),
});

export type TelegramUpdate = z.infer<typeof updateSchema>;
export type TelegramUser = z.infer<typeof userSchema>;
export type IncomingMessage = z.infer<typeof messageSchema>;
export type CallbackQuery = z.infer<typeof callbackQuerySchema>;

export function parseUpdate(body: unknown): TelegramUpdate | null {
  const parsed = updateSchema.safeParse(body);
  return parsed.success ? parsed.data : null;
}

/** `/start@JoybandBot login_x` -> { command: "start", args: "login_x" }. */
export function parseCommand(text: string | undefined): { command: string; args: string } | null {
  if (!text?.startsWith("/")) return null;
  const match = /^\/([A-Za-z0-9_]{1,32})(?:@[A-Za-z0-9_]+)?(?:\s+([\s\S]*))?$/.exec(text.trim());
  if (!match) return null;
  return { command: match[1].toLowerCase(), args: (match[2] ?? "").trim() };
}

export type StartRoute =
  | { kind: "plain" }
  /** `/start app` from the website's "Open in Telegram" link. */
  | { kind: "app" }
  | { kind: "login"; token: string }
  | { kind: "booking"; token: string }
  | { kind: "connect_group"; token: string }
  | { kind: "invite"; token: string }
  /** A payload we do not recognise or a malformed token. */
  | { kind: "invalid" };

export function routeStart(args: string): StartRoute {
  if (!args) return { kind: "plain" };
  if (args === MINI_APP_START_PAYLOAD) return { kind: "app" };
  const inviteToken = parseInvitePayload(args);
  if (inviteToken) return { kind: "invite", token: inviteToken };
  const parsed = parseStartPayload(args);
  if (!parsed) return { kind: "invalid" };
  if (parsed.purpose === "login") return { kind: "login", token: parsed.token };
  if (parsed.purpose === "connect_group") return { kind: "connect_group", token: parsed.token };
  return { kind: "booking", token: parsed.token };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Callback data namespaces (all under Telegram's 64-byte limit):
 * - `bk:c|d:<bookingId>`  staff confirm / decline (templates.ts)
 * - `bk:k|x:<bookingId>`  guest keep / cancel from the reminder (templates.ts)
 * - `bk:t:<bookingId>`    staff "table cleaned" (templates.ts)
 * - `lg:y:<token>`, `lg:n` web sign-in confirm / cancel
 * - `bf:y|n:<linkId>`     confirm / cancel a web draft (telegram_link_tokens.id)
 * - `iv:y|n:<inviteId>`   accept / decline a staff invite (staff_invites.id)
 */
export type CallbackAction =
  | { ns: "bk"; action: "confirm" | "decline" | "keep" | "cancel" | "cleaned"; bookingId: string }
  | { ns: "lg"; action: "confirm"; token: string }
  | { ns: "lg"; action: "cancel" }
  | { ns: "bf"; action: "confirm" | "cancel"; linkId: string }
  | { ns: "iv"; action: "accept" | "decline"; inviteId: string };

const BK_ACTIONS = { c: "confirm", d: "decline", k: "keep", x: "cancel", t: "cleaned" } as const;

export const botCallbackData = {
  loginConfirm: (token: string) => `lg:y:${token}`,
  loginCancel: () => "lg:n",
  draftConfirm: (linkId: string) => `bf:y:${linkId}`,
  draftCancel: (linkId: string) => `bf:n:${linkId}`,
  inviteAccept: (inviteId: string) => `iv:y:${inviteId}`,
  inviteDecline: (inviteId: string) => `iv:n:${inviteId}`,
} as const;

export function parseCallbackData(data: string | undefined): CallbackAction | null {
  if (!data) return null;
  const [ns, code, value, ...rest] = data.split(":");
  if (rest.length > 0) return null;
  if (ns === "bk" && Object.hasOwn(BK_ACTIONS, code) && value && UUID.test(value)) {
    return { ns, action: BK_ACTIONS[code as keyof typeof BK_ACTIONS], bookingId: value.toLowerCase() };
  }
  if (ns === "lg" && code === "y" && isWellFormedToken(value)) return { ns, action: "confirm", token: value };
  if (ns === "lg" && code === "n" && value === undefined) return { ns, action: "cancel" };
  if (ns === "bf" && (code === "y" || code === "n") && value && UUID.test(value)) {
    return { ns, action: code === "y" ? "confirm" : "cancel", linkId: value.toLowerCase() };
  }
  if (ns === "iv" && (code === "y" || code === "n") && value && UUID.test(value)) {
    return { ns, action: code === "y" ? "accept" : "decline", inviteId: value.toLowerCase() };
  }
  return null;
}
