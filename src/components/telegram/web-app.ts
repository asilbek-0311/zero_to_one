/**
 * The parts of Telegram's `window.Telegram.WebApp` the site uses
 * (https://core.telegram.org/bots/webapps#initializing-mini-apps).
 * `initDataUnsafe` is deliberately left out: only the server's validation of
 * the raw `initData` string is trusted.
 */
export interface TelegramBottomButton {
  setParams(params: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean }): void;
  show(): void;
  hide(): void;
  showProgress(leaveActive?: boolean): void;
  hideProgress(): void;
  onClick(callback: () => void): void;
  offClick(callback: () => void): void;
}

export interface TelegramWebApp {
  initData: string;
  version: string;
  colorScheme: "light" | "dark";
  isVersionAtLeast(version: string): boolean;
  ready(): void;
  expand(): void;
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
  setBottomBarColor?(color: string): void;
  BackButton?: {
    show(): void;
    hide(): void;
    onClick(callback: () => void): void;
    offClick(callback: () => void): void;
  };
  MainButton?: TelegramBottomButton;
  HapticFeedback?: { notificationOccurred(type: "error" | "success" | "warning"): void };
  /** Since Bot API 6.9. The callback gets `true` when the user shared the contact. */
  requestContact?(callback?: (shared: boolean) => void): void;
}

declare global {
  interface Window {
    Telegram?: { WebApp?: TelegramWebApp };
  }
}

export const TELEGRAM_WEB_APP_SRC = "https://telegram.org/js/telegram-web-app.js";
/** Set by the bot's buttons: `<site>/<locale>?tgwa=1` (src/lib/telegram/mini-app.ts). */
const LAUNCH_PARAM = "tgwa";
const LAUNCH_FLAG = "jb_tgwa";
/** The locale redirect happens once per Mini App launch. */
const LOCALE_FLAG = "jb_tgwa_locale";

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Was the page opened as the Mini App? True for `?tgwa=1`, Telegram's launch
 * hash, an earlier page of the same launch (sessionStorage), or an already
 * loaded WebApp with initData. Idempotent; client only.
 */
export function detectMiniAppLaunch(): boolean {
  const params = new URLSearchParams(window.location.search);
  const launched = params.get(LAUNCH_PARAM) === "1" || window.location.hash.includes("tgWebAppData");
  if (launched) storage()?.setItem(LAUNCH_FLAG, "1");
  return launched || storage()?.getItem(LAUNCH_FLAG) === "1" || Boolean(window.Telegram?.WebApp?.initData);
}

export function forgetMiniAppLaunch(): void {
  storage()?.removeItem(LAUNCH_FLAG);
}

/** True once per launch: the caller may move the user to their own language. */
export function takeLocaleRedirectTurn(): boolean {
  const store = storage();
  if (!store || store.getItem(LOCALE_FLAG) === "1") return false;
  store.setItem(LOCALE_FLAG, "1");
  return true;
}

let loading: Promise<TelegramWebApp | null> | null = null;

/** Telegram's script, loaded only for Mini App launches. Resolves null when it cannot load. */
export function loadTelegramWebApp(): Promise<TelegramWebApp | null> {
  if (window.Telegram?.WebApp) return Promise.resolve(window.Telegram.WebApp);
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = TELEGRAM_WEB_APP_SRC;
    script.async = true;
    script.onload = () => resolve(window.Telegram?.WebApp ?? null);
    script.onerror = () => {
      loading = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * `/uz/r/x` -> `/ru/r/x` when the user's locale differs and is one of
 * `locales`; null when nothing should change.
 */
export function localizedPath(pathname: string, userLocale: string, locales: readonly string[]): string | null {
  if (!locales.includes(userLocale)) return null;
  const [, first = "", ...rest] = pathname.split("/");
  if (!locales.includes(first) || first === userLocale) return null;
  return `/${[userLocale, ...rest].join("/")}`;
}

/** Root screens (`/uz`, `/admin`) have no Telegram back button. */
export function isRootPath(pathname: string): boolean {
  return pathname.split("/").filter(Boolean).length <= 1;
}
