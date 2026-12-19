"use client";

import { useCallback, useRef, useState } from "react";
import { confirmDraftInApp } from "@/app/[locale]/r/[slug]/actions";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
import type { TelegramWebApp } from "@/components/telegram/web-app";

export type InAppNotice = "phoneDeclined" | "phoneTimeout" | "bookingLimit" | "error";

export type InAppPhase =
  | { kind: "idle"; notice?: InAppNotice }
  /** Telegram's "share your phone" sheet is open, or the bot is saving the contact. */
  | { kind: "phone" }
  | { kind: "confirming" }
  | { kind: "done"; status: "requested" | "confirmed" }
  /** Slot taken, hold gone, or the draft is no longer this guest's. */
  | { kind: "ended" };

const PHONE_POLL_MS = 1500;
const PHONE_WAIT_MS = 45_000;

function requestContact(webApp: TelegramWebApp): Promise<boolean> {
  return new Promise((resolve) => {
    if (!webApp.requestContact) {
      resolve(false);
      return;
    }
    webApp.requestContact((shared) => resolve(Boolean(shared)));
  });
}

/** The bot saves the shared contact from Telegram's message; wait until the server sees it. */
async function waitForPhone(): Promise<boolean> {
  const deadline = Date.now() + PHONE_WAIT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch("/api/me/phone-status", { cache: "no-store" });
      if (res.ok && ((await res.json()) as { hasPhone?: boolean }).hasPhone) return true;
    } catch {
      // Network blip: try again.
    }
    await new Promise((resolve) => window.setTimeout(resolve, PHONE_POLL_MS));
  }
  return false;
}

/**
 * The one-tap Mini App confirmation (SPEC-MVP 2, step 7): ask for the phone
 * with requestContact only when it is not on file, wait for the bot to save
 * it, then confirm the draft with the server action. The server re-checks
 * everything; nothing here is trusted.
 */
export function useInAppConfirm(bookingId: string): { phase: InAppPhase; run: () => Promise<void> } {
  const miniApp = useMiniApp();
  const [phase, setPhase] = useState<InAppPhase>({ kind: "idle" });
  const running = useRef(false);
  const { webApp, user, markPhoneVerified } = miniApp;
  const hasPhone = Boolean(user?.hasPhone);

  const askPhone = useCallback(async (): Promise<InAppNotice | null> => {
    if (!webApp) return "error";
    setPhase({ kind: "phone" });
    if (!(await requestContact(webApp))) return "phoneDeclined";
    if (!(await waitForPhone())) return "phoneTimeout";
    markPhoneVerified();
    return null;
  }, [webApp, markPhoneVerified]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    const haptic = (type: "success" | "error") => webApp?.HapticFeedback?.notificationOccurred(type);
    try {
      let needPhone = !hasPhone;
      for (let attempt = 0; attempt < 2; attempt++) {
        if (needPhone) {
          const notice = await askPhone();
          if (notice) {
            setPhase({ kind: "idle", notice });
            return;
          }
        }
        setPhase({ kind: "confirming" });
        const result = await confirmDraftInApp({ bookingId });
        if (result.ok) {
          haptic("success");
          setPhase({ kind: "done", status: result.status });
          return;
        }
        if (result.reason === "phone_required" && !needPhone) {
          needPhone = true; // the client thought the phone was on file
          continue;
        }
        if (result.reason === "booking_limit") {
          haptic("error");
          setPhase({ kind: "idle", notice: "bookingLimit" });
          return;
        }
        if (result.reason === "signed_out" || result.reason === "invalid" || result.reason === "phone_required") {
          setPhase({ kind: "idle", notice: "error" });
          return;
        }
        haptic("error");
        setPhase({ kind: "ended" });
        return;
      }
    } catch {
      setPhase({ kind: "idle", notice: "error" });
    } finally {
      running.current = false;
    }
  }, [bookingId, hasPhone, askPhone, webApp]);

  return { phase, run };
}
