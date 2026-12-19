import { createHmac } from "node:crypto";
import type { Page } from "@playwright/test";
import { e2eEnv } from "./env";
import type { FakeUser } from "./telegram";

/**
 * A fake `window.Telegram.WebApp`, injected before the page loads. The site
 * then skips loading telegram-web-app.js and treats the page as the Mini App.
 * initData is signed with the e2e dummy bot token exactly like Telegram does,
 * so the server's real validation runs.
 */

export function signInitData(user: FakeUser, languageCode = "uz", botToken: string = e2eEnv().botToken): string {
  const fields: Record<string, string> = {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: `e2e-${user.id}`,
    user: JSON.stringify({ id: user.id, first_name: user.firstName, language_code: languageCode }),
  };
  const dataCheckString = Object.keys(fields)
    .sort()
    .map((key) => `${key}=${fields[key]}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(botToken).digest();
  const hash = createHmac("sha256", secret).update(dataCheckString).digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

declare global {
  interface Window {
    /** Set by the fake: the page asked for the contact. */
    __jbContactRequested?: boolean;
    /** Finish the fake contact sheet (true = shared). */
    __jbShareContact?: (shared: boolean) => void;
    __jbHaptics?: string[];
  }
}

export async function installFakeWebApp(page: Page, initData: string): Promise<void> {
  await page.addInitScript((data: string) => {
    const noop = () => undefined;
    const button = { setParams: noop, show: noop, hide: noop, showProgress: noop, hideProgress: noop, onClick: noop, offClick: noop };
    window.__jbHaptics = [];
    window.Telegram = {
      WebApp: {
        initData: data,
        version: "8.0",
        colorScheme: "light",
        isVersionAtLeast: () => true,
        ready: noop,
        expand: noop,
        setHeaderColor: noop,
        setBackgroundColor: noop,
        BackButton: { show: noop, hide: noop, onClick: noop, offClick: noop },
        MainButton: button,
        HapticFeedback: { notificationOccurred: (type: string) => void window.__jbHaptics?.push(type) },
        requestContact: (callback?: (shared: boolean) => void) => {
          window.__jbContactRequested = true;
          window.__jbShareContact = (shared) => callback?.(shared);
        },
      },
    };
  }, initData);
}
