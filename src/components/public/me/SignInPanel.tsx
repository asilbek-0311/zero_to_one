"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Object3D } from "@/components/art/Object3D";
import { Shape } from "@/components/art/shapes";
import { BTN } from "@/components/ui/styles";
import { TelegramIcon } from "@/components/ui/TelegramIcon";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
import { pollOutcome, RATE_LIMITED_STATUS } from "@/lib/auth/login-poll";

type State =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "waiting"; token: string; botUrl: string }
  | { kind: "expired" }
  | { kind: "rate_limited" }
  | { kind: "error" };

const POLL_MS = 2500;

/**
 * Web sign-in through the bot deep link (SPEC-MVP 2, step 10):
 * POST /api/auth/telegram/start -> open botUrl -> poll status -> refresh.
 * Inside the Mini App the guest is signed in automatically, so this shows a
 * short "signing in" state instead (it falls back to the panel if that fails).
 */
export function SignInPanel({ appHref }: { appHref: string | null }) {
  const t = useTranslations("Me");
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });
  const miniApp = useMiniApp();

  async function start() {
    setState({ kind: "starting" });
    // Open the tab synchronously in the click so popup blockers allow it.
    const tab = window.open("about:blank", "_blank");
    try {
      const res = await fetch("/api/auth/telegram/start", { method: "POST" });
      if (res.status === RATE_LIMITED_STATUS) {
        tab?.close();
        setState({ kind: "rate_limited" });
        return;
      }
      if (!res.ok) throw new Error(`start failed: ${res.status}`);
      const body = (await res.json()) as { token: string; botUrl: string };
      if (tab) {
        tab.opener = null;
        tab.location.href = body.botUrl;
      }
      setState({ kind: "waiting", token: body.token, botUrl: body.botUrl });
    } catch {
      tab?.close();
      setState({ kind: "error" });
    }
  }

  const token = state.kind === "waiting" ? state.token : null;
  useEffect(() => {
    if (!token) return;
    let stopped = false;
    async function poll() {
      try {
        const res = await fetch(`/api/auth/telegram/status?t=${encodeURIComponent(token as string)}`, { cache: "no-store" });
        if (stopped) return;
        const outcome = pollOutcome(res.status, await res.json().catch(() => null));
        if (stopped) return;
        if (outcome === "ok") {
          stopped = true;
          router.refresh();
        } else if (outcome === "expired" || outcome === "rate_limited") {
          stopped = true;
          setState({ kind: outcome });
        }
      } catch {
        // Try again on the next tick.
      }
    }
    const timer = window.setInterval(poll, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [token, router]);

  const note = "text-[15px] leading-relaxed text-white/85";

  if (miniApp.status === "starting" || miniApp.status === "signed_in") {
    return (
      <div role="status" aria-busy="true" className="flex items-center gap-3 rounded-xl bg-tile px-6 py-8 text-base font-semibold">
        <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-alert-dot" />
        {t("signInMiniApp")}
      </div>
    );
  }

  return (
    <section aria-labelledby="signin-title" className="relative isolate overflow-hidden rounded-xl bg-coal px-6 pt-8 pb-8 text-white md:px-14 md:py-16">
      <Shape name="star" className="absolute -top-24 -right-20 -z-10 h-80 text-art-teal md:-top-40 md:-right-10 md:h-[42rem]" />
      <div className="flex flex-col items-center gap-8 md:flex-row md:justify-between">
        <Object3D name="phone" eager sizes="(min-width: 768px) 280px, 180px" className="w-44 md:order-2 md:mr-16 md:w-64" />
        <div className="flex w-full max-w-lg flex-col gap-4">
          <h2 id="signin-title" className="type-h1">
            {t("signInTitle")}
          </h2>
          <p className="text-[17px] leading-relaxed text-white/80">{t("signInBody")}</p>

          <div className="mt-3 flex flex-col items-start gap-4" aria-live="polite">
            {state.kind === "waiting" ? (
              <>
                <a href={state.botUrl} target="_blank" rel="noopener noreferrer" className={`${BTN.accent} min-h-16 w-full sm:w-auto sm:px-9`}>
                  <TelegramIcon />
                  {t("signInOpen")}
                </a>
                <p className={`flex items-center gap-3 ${note}`}>
                  <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-lime" />
                  {t("signInWaiting")}
                </p>
              </>
            ) : (
              <button type="button" onClick={start} disabled={state.kind === "starting"} className={`${BTN.accent} min-h-16 w-full sm:w-auto sm:px-9`}>
                <TelegramIcon />
                {state.kind === "starting" ? t("signInStarting") : state.kind === "idle" ? t("signIn") : t("retry")}
              </button>
            )}
            {state.kind === "expired" && <p className={note}>{t("signInExpired")}</p>}
            {appHref && miniApp.status === "off" && (
              <a href={appHref} target="_blank" rel="noopener noreferrer" className="rounded-sm text-[15px] font-semibold text-lime underline underline-offset-4">
                {t("openInTelegram")}
              </a>
            )}
            {state.kind === "rate_limited" && (
              <p role="alert" className={note}>
                {t("signInRateLimited")}
              </p>
            )}
            {state.kind === "error" && (
              <p role="alert" className={note}>
                {t("signInError")}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
