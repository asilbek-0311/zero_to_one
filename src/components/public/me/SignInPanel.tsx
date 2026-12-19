"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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
 */
export function SignInPanel() {
  const t = useTranslations("Me");
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });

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

  const button =
    "flex h-14 w-full items-center justify-center gap-2.5 rounded-[14px] bg-plum px-5 text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-plum-deep active:scale-[0.98] disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-72";

  return (
    <section
      aria-labelledby="signin-title"
      className="relative overflow-hidden rounded-[28px] bg-plum px-6 py-10 text-white md:px-12 md:py-14"
    >
      <span aria-hidden="true" className="absolute -top-10 -right-6 tracking-tight text-[220px] leading-none text-orchid/15 select-none">
        J
      </span>
      <div className="relative flex max-w-lg flex-col gap-4">
        <h2 id="signin-title" className="tracking-tight text-5xl leading-[0.95] font-semibold">
          {t("signInTitle")}
        </h2>
        <p className="text-[15px] leading-relaxed text-white/85">{t("signInBody")}</p>

        <div className="mt-2 flex flex-col gap-3" aria-live="polite">
          {state.kind === "waiting" ? (
            <>
              <a href={state.botUrl} target="_blank" rel="noopener noreferrer" className={button}>
                {t("signInOpen")}
              </a>
              <p className="flex items-center gap-2 text-sm text-orchid-soft">
                <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-orchid-note motion-reduce:animate-none" />
                {t("signInWaiting")}
              </p>
            </>
          ) : (
            <button type="button" onClick={start} disabled={state.kind === "starting"} className={button}>
              {state.kind === "starting" ? t("signInStarting") : state.kind === "idle" ? t("signIn") : t("retry")}
            </button>
          )}
          {state.kind === "expired" && <p className="text-sm text-orchid-soft">{t("signInExpired")}</p>}
          {state.kind === "rate_limited" && (
            <p role="alert" className="text-sm text-orchid-soft">
              {t("signInRateLimited")}
            </p>
          )}
          {state.kind === "error" && (
            <p role="alert" className="text-sm text-orchid-soft">
              {t("signInError")}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
