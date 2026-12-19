import type { MessageLocale } from "./payload";

/** Telegram refuses inline URL buttons that point at the machine itself. */
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/**
 * Restaurant page for the "Book again" button: `<site>/<locale>/r/<slug>`.
 * Undefined when the site URL is missing, not http(s) or points at localhost,
 * so the message goes out without a button instead of failing.
 */
export function bookAgainUrl(
  siteUrl: string | undefined,
  locale: MessageLocale,
  restaurantSlug: string,
): string | undefined {
  const base = siteUrl?.trim().replace(/\/+$/, "");
  if (!base) return undefined;
  let host: string;
  try {
    const url = new URL(base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    host = url.hostname;
  } catch {
    return undefined;
  }
  if (LOCAL_HOSTS.has(host)) return undefined;
  return `${base}/${locale}/r/${encodeURIComponent(restaurantSlug)}`;
}
