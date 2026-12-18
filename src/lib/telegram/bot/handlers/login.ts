import { confirmLinkToken, getLinkTokenStatus } from "@/lib/auth/link-tokens";
import { answer, editHtml, inlineRow, sendHtml, upsertSender, userLocale, type BotDeps } from "../context";
import { loginPromptText, t } from "../texts";
import { botCallbackData, type CallbackQuery, type IncomingMessage, type TelegramUser } from "../update";

/**
 * Web sign-in (SPEC-MVP 2, step 10). Opening `/start login_<token>` only
 * asks; the token is bound to this Telegram account on the Confirm tap, so a
 * login link sent by someone else cannot silently sign their browser in as
 * you (anti-phishing). The raw token rides in the button's callback data
 * (`lg:y:<token>`, 48 bytes), visible only in this private chat.
 */
export async function handleStartLogin(deps: BotDeps, message: IncomingMessage, from: TelegramUser, token: string) {
  const user = await upsertSender(deps, from);
  const locale = userLocale(user);
  const status = await getLinkTokenStatus(deps.db, { token, purpose: "login", now: deps.now() });
  if (status !== "pending") return sendHtml(deps, message.chat.id, t(locale, "linkExpired"));
  return sendHtml(
    deps,
    message.chat.id,
    loginPromptText(locale),
    inlineRow([t(locale, "confirm"), botCallbackData.loginConfirm(token)], [t(locale, "cancel"), botCallbackData.loginCancel()]),
  );
}

export async function handleLoginCallback(
  deps: BotDeps,
  query: CallbackQuery,
  action: { action: "confirm"; token: string } | { action: "cancel" },
) {
  const user = await upsertSender(deps, query.from);
  const locale = userLocale(user);
  let text: string;
  if (action.action === "cancel") {
    text = t(locale, "loginCancelled");
  } else {
    const claim = await confirmLinkToken(deps.db, {
      token: action.token,
      purpose: "login",
      userId: user.id,
      now: deps.now(),
    });
    text = t(locale, claim ? "loginDone" : "linkExpired");
  }
  await answer(deps, query.id);
  if (query.message) await editHtml(deps, query.message.chat.id, query.message.message_id, text);
}
