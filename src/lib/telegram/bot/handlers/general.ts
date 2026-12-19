import { and, asc, eq, gt, inArray } from "drizzle-orm";
import { bookings, branches, guests, restaurants } from "@/db/schema";
import { sendHtml, upsertSender, userLocale, type BotDeps } from "../context";
import type { InlineKeyboardMarkup } from "@/lib/telegram/bot-api";
import { miniAppUrl } from "@/lib/telegram/mini-app";
import { openAppLabel, upcomingListText, welcomeText, type UpcomingView } from "../texts";
import type { IncomingMessage, TelegramUser } from "../update";

const MY_LIMIT = 10;

/**
 * `/start`, `/start app`, `/help`, and anything we do not understand. Shows
 * the "Open Joyband" Mini App button when the site is on https.
 */
export async function handleWelcome(deps: BotDeps, message: IncomingMessage, from: TelegramUser) {
  const user = await upsertSender(deps, from);
  const locale = userLocale(user);
  const appUrl = miniAppUrl(deps.siteUrl, locale);
  const keyboard: InlineKeyboardMarkup | undefined = appUrl
    ? { inline_keyboard: [[{ text: openAppLabel(locale), web_app: { url: appUrl } }]] }
    : undefined;
  return sendHtml(deps, message.chat.id, welcomeText(locale, deps.siteUrl, Boolean(appUrl)), keyboard);
}

/** `/my`: the sender's upcoming requested and confirmed bookings. */
export async function handleMy(deps: BotDeps, message: IncomingMessage, from: TelegramUser) {
  const user = await upsertSender(deps, from);
  const rows = await deps.db
    .select({
      status: bookings.status,
      startsAt: bookings.startsAt,
      partySize: bookings.partySize,
      restaurantName: restaurants.name,
      branchName: branches.name,
    })
    .from(bookings)
    .innerJoin(guests, eq(guests.id, bookings.guestId))
    .innerJoin(branches, eq(branches.id, bookings.branchId))
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(
      and(
        eq(guests.userId, user.id),
        inArray(bookings.status, ["requested", "confirmed"]),
        gt(bookings.startsAt, deps.now()),
      ),
    )
    .orderBy(asc(bookings.startsAt))
    .limit(MY_LIMIT);

  const items: UpcomingView[] = rows.map((r) => ({ ...r, startsAt: r.startsAt.toISOString() }));
  return sendHtml(deps, message.chat.id, upcomingListText(userLocale(user), items));
}
