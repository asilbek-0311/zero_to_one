import { acceptStaffInvite, previewStaffInvite } from "@/lib/auth/staff-invites";
import { answer, editHtml, inlineRow, sendHtml, upsertSender, userLocale, type BotDeps } from "../context";
import { inviteAcceptedText, invitePromptText, t } from "../texts";
import { botCallbackData, type CallbackQuery, type IncomingMessage, type TelegramUser } from "../update";

/**
 * Staff invite deep link (`/start invite_<token>`):
 *   /start invite_<token> -> show restaurant + role + [Accept] [Decline]
 *   Accept tap            -> atomically claim invite -> active membership -> link to /admin
 */
export async function handleStartInvite(deps: BotDeps, message: IncomingMessage, from: TelegramUser, token: string) {
  const chatId = message.chat.id;
  const user = await upsertSender(deps, from);
  const locale = userLocale(user);
  const preview = await previewStaffInvite(deps.db, { token, now: deps.now() });
  if (!preview) return sendHtml(deps, chatId, t(locale, "inviteInvalid"));

  return sendHtml(
    deps,
    chatId,
    invitePromptText(locale, preview),
    inlineRow(
      [t(locale, "inviteAccept"), botCallbackData.inviteAccept(preview.id)],
      [t(locale, "cancel"), botCallbackData.inviteDecline(preview.id)],
    ),
  );
}

export async function handleInviteCallback(
  deps: BotDeps,
  query: CallbackQuery,
  action: { action: "accept" | "decline"; inviteId: string },
) {
  const user = await upsertSender(deps, query.from);
  const locale = userLocale(user);
  const message = query.message;
  const finish = async (text: string) => {
    await answer(deps, query.id);
    if (message) await editHtml(deps, message.chat.id, message.message_id, text);
  };

  if (action.action === "decline") return finish(t(locale, "inviteDeclined"));

  const result = await acceptStaffInvite(deps.db, { inviteId: action.inviteId, userId: user.id, now: deps.now() });
  if (!result.ok) return finish(t(locale, result.reason === "disabled_member" ? "inviteDisabledMember" : "inviteInvalid"));
  return finish(inviteAcceptedText(locale, result, deps.siteUrl));
}
