import { answer, senderLocale, sendHtml, type BotDeps } from "./context";
import { handleBookingCallback } from "./handlers/bookings";
import { handleContact, handleDraftCallback, handleStartBooking } from "./handlers/draft";
import { handleMy, handleWelcome } from "./handlers/general";
import { handleChatId, handleConnectGroup } from "./handlers/group-connect";
import { handleInviteCallback, handleStartInvite } from "./handlers/invite";
import { handleLoginCallback, handleStartLogin } from "./handlers/login";
import { t } from "./texts";
import { parseCallbackData, parseCommand, routeStart, type CallbackQuery, type IncomingMessage, type TelegramUpdate } from "./update";

/** What the webhook did with an update (for logs and tests). */
export type UpdateOutcome = "message" | "callback" | "ignored";

/**
 * Route one Telegram update. Private chats handle all guest/staff commands;
 * group chats only handle `/start grp_<token>` (1-click branch group link)
 * and `/chatid` (platform admins). Bots and general group chatter are ignored.
 */
export async function handleUpdate(deps: BotDeps, update: TelegramUpdate): Promise<UpdateOutcome> {
  if (update.callback_query) {
    if (update.callback_query.from.is_bot) return "ignored";
    await handleCallback(deps, update.callback_query);
    return "callback";
  }
  const message = update.message;
  if (!message?.from || message.from.is_bot) return "ignored";

  if (message.chat.type === "group" || message.chat.type === "supergroup") {
    return handleGroupMessage(deps, message);
  }
  if (message.chat.type !== "private") return "ignored";

  try {
    await handleMessage(deps, message);
  } catch (error) {
    await sendHtml(deps, message.chat.id, t(senderLocale(message.from), "error")).catch(() => undefined);
    throw error;
  }
  return "message";
}

async function handleGroupMessage(deps: BotDeps, message: IncomingMessage): Promise<UpdateOutcome> {
  const from = message.from;
  if (!from) return "ignored";
  const command = parseCommand(message.text);
  if (!command) return "ignored";

  if (command.command === "start") {
    const route = routeStart(command.args);
    if (route.kind !== "connect_group") return "ignored";
    try {
      await handleConnectGroup(deps, message, from, route.token);
    } catch (error) {
      await sendHtml(deps, message.chat.id, t(senderLocale(from), "error")).catch(() => undefined);
      throw error;
    }
    return "message";
  }

  if (command.command === "chatid") {
    const handled = await handleChatId(deps, message, from);
    return handled ? "message" : "ignored";
  }

  return "ignored";
}

async function handleMessage(deps: BotDeps, message: IncomingMessage): Promise<void> {
  const from = message.from;
  if (!from) return;
  if (message.contact) {
    await handleContact(deps, message, from);
    return;
  }
  const command = parseCommand(message.text);
  if (command?.command === "start") {
    const route = routeStart(command.args);
    if (route.kind === "login") await handleStartLogin(deps, message, from, route.token);
    else if (route.kind === "booking") await handleStartBooking(deps, message, from, route.token);
    else if (route.kind === "connect_group") await handleConnectGroup(deps, message, from, route.token);
    else if (route.kind === "invite") await handleStartInvite(deps, message, from, route.token);
    else await handleWelcome(deps, message, from);
    return;
  }
  if (command?.command === "my") {
    await handleMy(deps, message, from);
    return;
  }
  if (command?.command === "chatid") {
    const handled = await handleChatId(deps, message, from);
    if (handled) return;
  }
  await handleWelcome(deps, message, from);
}

async function handleCallback(deps: BotDeps, query: CallbackQuery): Promise<void> {
  const action = parseCallbackData(query.data);
  if (!action) {
    await answer(deps, query.id);
    return;
  }
  try {
    if (action.ns === "bk") await handleBookingCallback(deps, query, action);
    else if (action.ns === "lg") await handleLoginCallback(deps, query, action);
    else if (action.ns === "iv") await handleInviteCallback(deps, query, action);
    else await handleDraftCallback(deps, query, action);
  } catch (error) {
    // Stop the spinner with a message, then let the webhook log the error.
    await answer(deps, query.id, t(senderLocale(query.from), "error"));
    throw error;
  }
}
