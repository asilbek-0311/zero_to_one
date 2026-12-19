"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Object3D } from "@/components/art/Object3D";
import { Shape } from "@/components/art/shapes";
import { Logo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { TelegramIcon } from "@/components/ui/TelegramIcon";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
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
  // Inside the Mini App the session comes from initData: no sign-in button.
  const miniApp = useMiniApp();
  const miniAppSigningIn = miniApp.status === "starting" || miniApp.status === "signed_in";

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
    <main className="flex min-h-dvh items-center justify-center p-3 md:p-6">
      <div className="grid w-full max-w-6xl gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:min-h-[40rem]">
        <section className="relative isolate flex flex-col justify-between gap-8 overflow-hidden rounded-xl bg-coal p-7 text-white md:p-12">
          <Shape name="clover" className="absolute -right-24 -bottom-28 -z-10 h-[26rem] text-coal-hi md:h-[38rem]" />
          <Logo inverted />
          <Object3D name="table" eager sizes="(min-width: 1024px) 520px, 80vw" className="mx-auto w-full max-w-64 md:max-w-lg" />
          <div className="hidden flex-col gap-3 sm:flex">
            <h1 className="type-h1 max-w-lg">{t("headline")}</h1>
            <p className="max-w-md text-[17px] leading-relaxed text-white/80">{t("subline")}</p>
          </div>
        </section>

        <section className="flex flex-col gap-8 rounded-xl bg-surface p-7 md:p-10">
          <div className="self-start md:self-end">
            <LocaleSwitch current={locale} />
          </div>
          <div className="flex flex-1 flex-col justify-center gap-5">
            <div className="flex flex-col gap-2">
              <h2 className="type-h1">{t("title")}</h2>
              <p className="text-base leading-relaxed text-muted">{t("hint")}</p>
            </div>

            {miniAppSigningIn ? (
              <p role="status" aria-busy="true" className="flex items-center gap-3 rounded-md bg-tile p-5 text-[15px] font-semibold">
                <span className="admin-pulse size-2.5 rounded-full bg-alert-dot" aria-hidden />
                {t("miniApp")}
              </p>
            ) : (
              <button type="button" onClick={start} disabled={phase === "starting"} className={cx(BUTTON.accent, "min-h-16 w-full text-[17px]")}>
                <TelegramIcon />
                {phase === "starting" ? t("starting") : t("button")}
              </button>
            )}

            {phase === "waiting" && (
              <div role="status" className="admin-fade-in flex flex-col items-start gap-3 rounded-md bg-tile p-5 text-[15px]">
                <p className="flex items-center gap-3 font-semibold">
                  <span className="admin-pulse size-2.5 rounded-full bg-alert-dot" aria-hidden />
                  {t("waiting")}
                </p>
                {botUrl && (
                  <a href={botUrl} target="_blank" rel="noreferrer" className="rounded-sm font-semibold text-olive underline underline-offset-4">
                    {t("openAgain")}
                  </a>
                )}
              </div>
            )}
            {(phase === "expired" || phase === "rate_limited" || phase === "error") && (
              <Notice role="alert">{t(phase === "expired" ? "expired" : phase === "rate_limited" ? "rateLimited" : "error")}</Notice>
            )}
          </div>
          <p className="text-sm leading-relaxed text-muted">{t("staffOnly")}</p>
        </section>
      </div>
    </main>
  );
}
