/**
 * The Telegram Mini App is the same site, opened with `?tgwa=1` so the client
 * knows to load telegram-web-app.js and sign in with initData
 * (src/components/telegram/TelegramWebAppProvider.tsx).
 */
export const MINI_APP_PARAM = "tgwa";
/** `/start app` (the website's "Open in Telegram" link) shows the Open Joyband button. */
export const MINI_APP_START_PAYLOAD = "app";

/**
 * `<site>/<locale>?tgwa=1`, or null when the site is not https: Telegram
 * rejects web_app buttons with any other scheme.
 */
export function miniAppUrl(siteUrl: string | undefined, locale: string): string | null {
  if (!siteUrl) return null;
  let url: URL;
  try {
    url = new URL(siteUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const target = new URL(`/${encodeURIComponent(locale)}`, url.origin);
  target.searchParams.set(MINI_APP_PARAM, "1");
  return target.toString();
}

/** `https://t.me/<bot>?start=app`: the website's "Open in Telegram" link. */
export function openInTelegramUrl(botUsername: string): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=${MINI_APP_START_PAYLOAD}`;
}

/** The "Open in Telegram" link from TELEGRAM_BOT_USERNAME, or null when it is not set. Server only. */
export function openInTelegramHref(): string | null {
  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  return botUsername ? openInTelegramUrl(botUsername) : null;
}
