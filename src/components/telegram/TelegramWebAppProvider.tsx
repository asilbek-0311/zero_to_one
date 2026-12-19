"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, use, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  detectMiniAppLaunch,
  forgetMiniAppLaunch,
  isRootPath,
  loadTelegramWebApp,
  localizedPath,
  takeLocaleRedirectTurn,
  type TelegramWebApp,
} from "./web-app";

/** `--color-canvas` in globals.css: Telegram's header and background match the page in light and dark Telegram. */
const BRAND_CANVAS = "#eef0e7";

export interface MiniAppUser {
  firstName: string;
  hasPhone: boolean;
  locale: string;
}

/**
 * - `off`: a normal browser visit.
 * - `starting`: launched from Telegram, signing in with initData.
 * - `signed_in`: the session cookie is set; `user` is known.
 * - `failed`: initData was refused or the network failed; the web sign-in shows.
 */
export type MiniAppStatus = "off" | "starting" | "signed_in" | "failed";

export interface MiniAppState {
  status: MiniAppStatus;
  webApp: TelegramWebApp | null;
  user: MiniAppUser | null;
  /** The bot saved the phone (after requestContact). */
  markPhoneVerified: () => void;
}

const OFF: MiniAppState = { status: "off", webApp: null, user: null, markPhoneVerified: () => undefined };
const MiniAppContext = createContext<MiniAppState>(OFF);

/** Mini App state for client components. Outside the provider: always "off". */
export function useMiniApp(): MiniAppState {
  return use(MiniAppContext);
}

type Auth =
  | { kind: "pending" }
  | { kind: "not_telegram" }
  | { kind: "signed_in"; user: MiniAppUser }
  | { kind: "failed" };

const noSubscribe = () => () => undefined;

interface ProviderProps {
  children: ReactNode;
  /** Locales of the public site; when set, the first launch moves the user to their own language. */
  locales?: readonly string[];
}

/**
 * Turns the site into the Telegram Mini App when it is opened from the bot
 * (`?tgwa=1`): loads telegram-web-app.js, calls ready() and expand(), matches
 * Telegram's colours to the page, wires the Back button, and signs in by
 * posting the raw initData to /api/auth/telegram/webapp. A normal browser
 * visit loads nothing.
 */
export function TelegramWebAppProvider({ children, locales }: ProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  // false on the server and during hydration, then the real answer.
  const launched = useSyncExternalStore(noSubscribe, detectMiniAppLaunch, () => false);
  const [webApp, setWebApp] = useState<TelegramWebApp | null>(null);
  const [auth, setAuth] = useState<Auth>({ kind: "pending" });
  // A string, so a refreshed server payload (new array, same locales) does not sign in again.
  const localeList = locales?.join(",") ?? "";

  useEffect(() => {
    if (!launched) return;
    let cancelled = false;
    void (async () => {
      const app = await loadTelegramWebApp();
      if (cancelled) return;
      if (!app?.initData) {
        // `?tgwa=1` in a normal browser: behave like the website.
        forgetMiniAppLaunch();
        setAuth({ kind: "not_telegram" });
        return;
      }
      prepare(app);
      setWebApp(app);
      try {
        const res = await fetch("/api/auth/telegram/webapp", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ initData: app.initData }),
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`webapp sign-in: ${res.status}`);
        const body = (await res.json()) as { user: MiniAppUser; session: "new" | "existing" };
        if (cancelled) return;
        setAuth({ kind: "signed_in", user: body.user });
        const known = localeList ? localeList.split(",") : null;
        const target = known && takeLocaleRedirectTurn() ? localizedPath(window.location.pathname, body.user.locale, known) : null;
        if (target) router.replace(`${target}${window.location.search}`);
        else if (body.session === "new") router.refresh(); // server components now see the session
      } catch {
        if (!cancelled) setAuth({ kind: "failed" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [launched, localeList, router]);

  // Telegram's Back button on every screen but the root ones.
  useEffect(() => {
    const back = webApp?.BackButton;
    if (!back) return;
    if (isRootPath(pathname)) {
      back.hide();
      return;
    }
    const goBack = () => router.back();
    back.onClick(goBack);
    back.show();
    return () => back.offClick(goBack);
  }, [webApp, pathname, router]);

  const value = useMemo<MiniAppState>(() => {
    if (!launched || auth.kind === "not_telegram") return OFF;
    const status: MiniAppStatus = auth.kind === "pending" ? "starting" : auth.kind;
    const user = auth.kind === "signed_in" ? auth.user : null;
    return {
      status,
      webApp,
      user,
      markPhoneVerified: () =>
        setAuth((current) => (current.kind === "signed_in" ? { kind: "signed_in", user: { ...current.user, hasPhone: true } } : current)),
    };
  }, [launched, auth, webApp]);

  return <MiniAppContext value={value}>{children}</MiniAppContext>;
}

/** ready(), full height, and Telegram's chrome in the brand canvas colour. */
function prepare(app: TelegramWebApp): void {
  document.documentElement.dataset.tgScheme = app.colorScheme;
  document.documentElement.dataset.miniApp = "";
  try {
    app.ready();
    app.expand();
    app.setHeaderColor?.(BRAND_CANVAS);
    app.setBackgroundColor?.(BRAND_CANVAS);
    app.setBottomBarColor?.(BRAND_CANVAS);
  } catch {
    // Older Telegram clients lack some methods; the page works without them.
  }
}
