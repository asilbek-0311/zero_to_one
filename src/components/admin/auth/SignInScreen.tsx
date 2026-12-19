"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/locales";
import { pollOutcome, RATE_LIMITED_STATUS } from "@/lib/auth/login-poll";
import { LocaleSwitch } from "../shell/LocaleSwitch";
import { BUTTON, cx } from "../ui/styles";

type Phase = "idle" | "starting" | "waiting" | "expired" | "rate_limited" | "error";

const POLL_MS = 2_000;

interface StartResponse {
  token: string;
  botUrl: string;
  expiresAt: string;
}

/**
 * Staff sign-in through the Telegram bot deep link (SPEC-MVP 2, step 10):
 * start a link token, open the bot, poll until the bot confirms, then reload.
 */
export function SignInScreen({ locale }: { locale: AdminLocale }) {
  const t = useTranslations("Admin.signIn");
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [botUrl, setBotUrl] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (phase !== "waiting") return;
    let cancelled = false;
    const poll = async () => {
      const token = tokenRef.current;
      if (!token || cancelled) return;
      try {
        const res = await fetch(`/api/auth/telegram/status?t=${encodeURIComponent(token)}`, { cache: "no-store" });
        const outcome = pollOutcome(res.status, await res.json().catch(() => null));
        if (cancelled) return;
        if (outcome === "ok") router.refresh();
        else if (outcome === "expired" || outcome === "rate_limited") setPhase(outcome);
      } catch {
        // Network blip: keep polling.
      }
    };
    const id = window.setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [phase, router]);

  async function start() {
    setPhase("starting");
    // Open the tab synchronously so popup blockers allow it, then point it at the bot.
    const tab = window.open("about:blank", "_blank");
    try {
      const res = await fetch("/api/auth/telegram/start", { method: "POST" });
      if (res.status === RATE_LIMITED_STATUS) {
        tab?.close();
        setPhase("rate_limited");
        return;
      }
      if (!res.ok) throw new Error(`start failed: ${res.status}`);
      const body = (await res.json()) as StartResponse;
      tokenRef.current = body.token;
      setBotUrl(body.botUrl);
      if (tab) tab.location.href = body.botUrl;
      setPhase("waiting");
    } catch {
      tab?.close();
      setPhase("error");
    }
  }

  return (
    <main className="grid min-h-dvh md:grid-cols-[1fr_480px]">
      <section className="relative hidden flex-col justify-center gap-6 overflow-hidden bg-green-950 px-16 text-ivory md:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 size-[420px] rounded-full border-[56px] border-gold/15"
        />
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-md bg-gold text-xl font-bold text-green-950">
            J
          </span>
          <span className="text-lg font-semibold tracking-wide">Joyband</span>
        </div>
        <h1 className="max-w-md font-display text-5xl leading-[1.05] font-semibold text-balance">{t("headline")}</h1>
        <p className="max-w-md text-base leading-relaxed text-ivory/75">{t("subline")}</p>
      </section>

      <section className="flex items-center justify-center border-hairline bg-surface p-8 md:border-l">
        <div className="flex w-full max-w-sm flex-col gap-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-wide text-gold-deep uppercase md:invisible">Joyband</span>
            <LocaleSwitch current={locale} />
          </div>
          <div className="flex flex-col gap-2">
            <h2 className="text-2xl font-bold">{t("title")}</h2>
            <p className="text-sm leading-relaxed text-muted">{t("hint")}</p>
          </div>

          <button
            type="button"
            onClick={start}
            disabled={phase === "starting"}
            className={cx(BUTTON.primary, "w-full bg-telegram hover:bg-telegram-hover")}
          >
            <TelegramIcon />
            {phase === "starting" ? t("starting") : t("button")}
          </button>

          {phase === "waiting" && (
            <div role="status" className="admin-fade-in flex flex-col gap-2 rounded-md bg-sage p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-green-800">
                <span className="admin-pulse size-2 rounded-full bg-green-800" aria-hidden />
                {t("waiting")}
              </p>
              {botUrl && (
                <a href={botUrl} target="_blank" rel="noreferrer" className="font-semibold text-green-800 underline">
                  {t("openAgain")}
                </a>
              )}
            </div>
          )}
          {phase === "expired" && (
            <p role="alert" className="rounded-md bg-warning-soft p-4 text-sm font-medium text-warning">
              {t("expired")}
            </p>
          )}
          {phase === "rate_limited" && (
            <p role="alert" className="rounded-md bg-warning-soft p-4 text-sm font-medium text-warning">
              {t("rateLimited")}
            </p>
          )}
          {phase === "error" && (
            <p role="alert" className="rounded-md bg-alert-soft p-4 text-sm font-medium text-alert">
              {t("error")}
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted">{t("staffOnly")}</p>
        </div>
      </section>
    </main>
  );
}

function TelegramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.2 13 1.4 11.5c-1-.3-1-1 .2-1.5l18.9-7.3c.9-.3 1.7.2 1.4 1.6Z" />
    </svg>
  );
}
