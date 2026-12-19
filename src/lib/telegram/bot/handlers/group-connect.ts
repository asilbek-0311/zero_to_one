import { eq } from "drizzle-orm";
import { branches, restaurants, users } from "@/db/schema";
import { canManageBranch, isPlatformAdmin, type AuthContext } from "@/lib/auth/permissions";
import { loadMemberships } from "@/lib/auth/users";
import { consumeGroupConnectToken, lookupGroupConnectToken } from "@/lib/telegram/group-connect";
import { senderLocale, sendHtml, userLocale, type BotDeps } from "../context";
import { chatIdReplyText, groupConnectedText, t } from "../texts";
import type { IncomingMessage, TelegramUser } from "../update";

async function loadAuth(deps: BotDeps, telegramId: number): Promise<{ auth: AuthContext; locale: ReturnType<typeof userLocale> } | null> {
  const [user] = await deps.db.select().from(users).where(eq(users.telegramId, telegramId)).limit(1);
  if (!user) return null;
  const memberships = await loadMemberships(deps.db, user.id);
  return {
    auth: { user: { id: user.id, isPlatformAdmin: user.isPlatformAdmin }, memberships },
    locale: userLocale(user),
  };
}

/**
 * `/start grp_<token>` sent in a Telegram group (triggered automatically when
 * a manager or platform admin clicks `t.me/<bot>?startgroup=grp_<token>`).
 *
 * Links the group to the branch (`staff_chat_id`, `staff_chat_title`) and
 * switches the branch to self-managed (`booking_via = 'restaurant'`).
 */
export async function handleConnectGroup(
  deps: BotDeps,
  message: IncomingMessage,
  from: TelegramUser,
  token: string,
): Promise<void> {
  const fallbackLocale = senderLocale(from);
  if (message.chat.type !== "group" && message.chat.type !== "supergroup") {
    await sendHtml(deps, message.chat.id, t(fallbackLocale, "groupConnectPrivateOnly"));
    return;
  }

  const now = deps.now();
  const pending = await lookupGroupConnectToken(deps.db, token, now);
  if (!pending) {
    await sendHtml(deps, message.chat.id, t(fallbackLocale, "groupConnectInvalid"));
    return;
  }

  const [branch] = await deps.db
    .select({
      id: branches.id,
      restaurantId: branches.restaurantId,
      name: branches.name,
      restaurantName: restaurants.name,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(eq(branches.id, pending.branchId))
    .limit(1);

  if (!branch) {
    await sendHtml(deps, message.chat.id, t(fallbackLocale, "groupConnectInvalid"));
    return;
  }

  const loaded = await loadAuth(deps, from.id);
  const locale = loaded?.locale ?? fallbackLocale;
  const allowed =
    loaded !== null &&
    (isPlatformAdmin(loaded.auth.user) || canManageBranch(loaded.auth, { id: branch.id, restaurantId: branch.restaurantId }));

  if (!allowed) {
    await sendHtml(deps, message.chat.id, t(locale, "groupConnectNotAllowed"));
    return;
  }

  const chatTitle = message.chat.title?.trim() || null;
  const linked = await deps.db.transaction(async (tx) => {
    const consumed = await consumeGroupConnectToken(tx, {
      id: pending.id,
      userId: loaded.auth.user.id,
      now,
    });
    if (!consumed) return false;
    await tx
      .update(branches)
      .set({
        staffChatId: message.chat.id,
        staffChatTitle: chatTitle,
        bookingVia: "restaurant",
      })
      .where(eq(branches.id, branch.id));
    return true;
  });

  if (!linked) {
    await sendHtml(deps, message.chat.id, t(locale, "groupConnectInvalid"));
    return;
  }

  await sendHtml(
    deps,
    message.chat.id,
    groupConnectedText(locale, { restaurantName: branch.restaurantName, branchName: branch.name }),
  );
}

/**
 * `/chatid` — replies with the Telegram chat id only for platform admins.
 * Non-admins are silently ignored so groups stay noise-free.
 */
export async function handleChatId(deps: BotDeps, message: IncomingMessage, from: TelegramUser): Promise<boolean> {
  const [user] = await deps.db.select().from(users).where(eq(users.telegramId, from.id)).limit(1);
  if (!user || !isPlatformAdmin({ id: user.id, isPlatformAdmin: user.isPlatformAdmin })) return false;
  await sendHtml(deps, message.chat.id, chatIdReplyText(userLocale(user), message.chat.id, message.chat.title));
  return true;
}
