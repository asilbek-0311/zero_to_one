"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { Object3D } from "@/components/art/Object3D";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
import type { TelegramBottomButton } from "@/components/telegram/web-app";
import { Notice } from "@/components/ui/Notice";
import { BTN } from "@/components/ui/styles";
import { DraftDone, DraftEnded } from "./DraftOutcome";
import { StepBar } from "./StepBar";
import type { DraftInfo } from "./types";
import { useInAppConfirm, type InAppPhase } from "./useInAppConfirm";

/** `coal` and white from globals.css: Telegram's main button in the brand's action colour. */
const MAIN_BUTTON_COLORS = { color: "#111210", text_color: "#ffffff" } as const;

interface InAppConfirmPanelProps {
  draft: DraftInfo;
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  onRestart: () => void;
}

/**
 * Step 3 inside the Telegram Mini App: no deep link. The confirmation starts
 * right away (the guest already tapped "Confirm booking" on the form); if it
 * stops (phone not shared, an error), Telegram's main button runs it again.
 */
export function InAppConfirmPanel({ draft, slug, restaurantName, address, phone, lat, lng, onRestart }: InAppConfirmPanelProps) {
  const t = useTranslations("Booking");
  const { phase, run } = useInAppConfirm(draft.bookingId);
  const mainButton = useMiniApp().webApp?.MainButton;
  useTelegramMainButton(mainButton, phase, t("app.confirm"), run);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void run();
  }, [run]);

  if (phase.kind === "done") {
    return (
      <DraftDone
        confirmed={phase.status === "confirmed"}
        draft={draft}
        slug={slug}
        restaurantName={restaurantName}
        address={address}
        phone={phone}
        lat={lat}
        lng={lng}
        onRestart={onRestart}
      />
    );
  }
  if (phase.kind === "ended") return <DraftEnded expired onRestart={onRestart} />;

  const busy = phase.kind === "phone" || phase.kind === "confirming";
  return (
    <div className="flex animate-rise flex-col gap-6">
      <StepBar step={3} />
      <div className="relative isolate min-h-47 overflow-hidden rounded-lg bg-lime p-5 pr-34">
        <p className="text-xl leading-tight font-extrabold tracking-[-0.02em]">{restaurantName}</p>
        <p className="mt-2 text-[15px] leading-snug font-semibold text-ink-2">{draft.summary}</p>
        <Object3D name="phone" small sizes="130px" className="absolute top-4 right-4 -z-10 w-26" />
      </div>
      <div>
        <h3 className="type-h2">{t("app.title")}</h3>
        <p className="mt-2 text-base leading-relaxed text-muted">{t("app.body")}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        {busy ? (
          <p className="flex items-center gap-2.5 rounded-field bg-tile px-5 py-4 text-[15px] text-ink-2" role="status" aria-live="polite">
            <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-alert-dot" />
            {phase.kind === "phone" ? t("app.waitingPhone") : t("app.confirming")}
          </p>
        ) : (
          !mainButton && (
            <button type="button" onClick={() => void run()} className={`${BTN.primary} w-full`}>
              {t("app.confirm")}
            </button>
          )
        )}
        {phase.kind === "idle" && phase.notice && <Notice role="alert">{t(`app.${phase.notice}`)}</Notice>}
      </div>
      <div className="border-t border-line pt-5">
        <button type="button" onClick={onRestart} disabled={busy} className={`${BTN.soft} w-full`}>
          {t("change")}
        </button>
      </div>
    </div>
  );
}

/** Drive Telegram's bottom main button from the phase: visible when idle, a spinner while busy. */
function useTelegramMainButton(
  main: TelegramBottomButton | undefined,
  phase: InAppPhase,
  label: string,
  run: () => Promise<void>,
): void {
  const busy = phase.kind === "phone" || phase.kind === "confirming";
  const visible = phase.kind === "idle" || busy;

  useEffect(() => {
    if (!main) return;
    if (!visible) {
      main.hide();
      return;
    }
    main.setParams({ text: label, ...MAIN_BUTTON_COLORS, is_visible: true, is_active: !busy });
    if (busy) main.showProgress(false);
    else main.hideProgress();
    const onClick = () => void run();
    main.onClick(onClick);
    return () => main.offClick(onClick);
  }, [main, visible, busy, label, run]);

  useEffect(() => () => main?.hide(), [main]);
}
