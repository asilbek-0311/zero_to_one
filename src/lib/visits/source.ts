/**
 * Where a visit came from, worked out in the browser. No server imports: the
 * server cleans the result again with `cleanSource` (src/lib/listings/track.ts).
 */

const SOURCE_KEY = "jb_from";

const REFERRERS: readonly [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "facebook"],
  [/(^|\.)(t\.me|telegram\.org)$/, "telegram"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(yandex|ya)\.[a-z.]+$/, "yandex"],
  [/(^|\.)github\.com$/, "github"],
];

interface Visit {
  /** `location.search` */
  search: string;
  referrer: string;
  userAgent: string;
}

/** The campaign written into the link: `?from=instagram` or `?utm_source=instagram`. */
export function linkSource(search: string): string | null {
  const params = new URLSearchParams(search);
  return (params.get("from") ?? params.get("utm_source"))?.slice(0, 32) || null;
}

/** A guess from what the browser tells us, for links without `?from=`. */
export function guessSource({ search, referrer, userAgent }: Visit): string | null {
  const params = new URLSearchParams(search);
  if (params.has("tgwa")) return "telegram"; // opened inside the bot
  if (params.has("igsh") || params.has("igshid") || /\bInstagram\b/.test(userAgent)) return "instagram";
  try {
    const host = new URL(referrer).hostname;
    return REFERRERS.find(([pattern]) => pattern.test(host))?.[1] ?? null;
  } catch {
    return null; // no referrer
  }
}

/** The source of this visit, remembered while they browse. A link with a campaign wins over the memory. */
export function visitSource(): string | null {
  const visit: Visit = { search: window.location.search, referrer: document.referrer, userAgent: navigator.userAgent };
  const named = linkSource(visit.search);
  try {
    const source = named ?? window.sessionStorage.getItem(SOURCE_KEY) ?? guessSource(visit);
    if (source) window.sessionStorage.setItem(SOURCE_KEY, source);
    return source;
  } catch {
    return named ?? guessSource(visit); // storage can be blocked
  }
}
