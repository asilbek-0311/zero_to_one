"use client";

import { Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import { BTN } from "@/components/ui/styles";
import { TelegramIcon } from "@/components/ui/TelegramIcon";
import { Link } from "@/i18n/navigation";
import { AddToCalendarLink } from "../AddToCalendarLink";
import { StepBar } from "./StepBar";
import type { DraftInfo } from "./types";
import { formatMmSs, useCountdown, useDraftStatus } from "./useDraftStatus";

interface ConfirmPanelProps {
  draft: DraftInfo;
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
  onRestart: () => void;
}

/** "Confirm in Telegram" and its outcomes (SPEC-MVP 2, steps 3–6). */
export function ConfirmPanel({ draft, slug, restaurantName, address, phone, onRestart }: ConfirmPanelProps) {
  const t = useTranslations("Booking");
  const tc = useTranslations("Common");
  const phase = useDraftStatus(draft.bookingId);
  const seconds = useCountdown(draft.expiresAt);

  if (phase === "requested" || phase === "confirmed") {
    const confirmed = phase === "confirmed";
    return (
      <div className="flex animate-rise flex-col gap-6" role="status">
        <div className="flex flex-col items-center rounded-lg bg-lime px-5 pt-6 pb-6 text-center">
          <Object3D name={confirmed ? "table" : "bell"} sizes="240px" className={confirmed ? "w-56" : "w-40"} />
          <h3 className="type-h2 mt-5">{confirmed ? t("done.confirmedTitle") : t("done.requestedTitle")}</h3>
          <p className="mt-2 text-[15px] leading-snug font-semibold text-ink-2">
            {restaurantName}
            <br />
            {draft.summary}
          </p>
        </div>
        <p className="text-base leading-relaxed text-muted">{confirmed ? t("done.confirmedBody") : t("done.requestedBody")}</p>
        <div className="flex flex-col gap-2.5">
          <Link href="/me" className={`${BTN.primary} w-full`}>
            {t("done.myBookings")}
          </Link>
          <AddToCalendarLink
            event={{
              uid: draft.bookingId,
              summary: t("calendarTitle", { name: restaurantName }),
              location: address,
              description: [tc("guests", { count: draft.partySize }), phone].filter(Boolean).join(", "),
              startsAt: draft.startsAt,
              endsAt: draft.endsAt,
            }}
            filename={`joyband-${slug}.ics`}
            label={t("done.addToCalendar")}
            className={`${BTN.soft} w-full`}
          />
        </div>
      </div>
    );
  }

  if (phase === "expired" || phase === "failed") {
    const expired = phase === "expired";
    return (
      <div className="flex animate-rise flex-col gap-5" role="alert">
        <div className="flex justify-center rounded-lg bg-tile py-7">
          <Object3D name="plate" sizes="220px" className="w-52" />
        </div>
        <div>
          <h3 className="type-h2">{expired ? t("expired.title") : t("failed.title")}</h3>
          <p className="mt-2 text-base leading-relaxed text-muted">{expired ? t("expired.body") : t("failed.body")}</p>
        </div>
        <button type="button" onClick={onRestart} className={`${BTN.primary} w-full`}>
          {t("expired.again")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex animate-rise flex-col gap-6">
      <StepBar step={3} />
      <div className="relative isolate min-h-47 overflow-hidden rounded-lg bg-lime p-5 pr-34">
        <p className="text-xl leading-tight font-extrabold tracking-[-0.02em]">{restaurantName}</p>
        <p className="mt-2 text-[15px] leading-snug font-semibold text-ink-2">{draft.summary}</p>
        <Object3D name="phone" small sizes="130px" className="absolute top-4 right-4 -z-10 w-26" />
      </div>
      <div>
        <h3 className="type-h2">{t("confirm.title")}</h3>
        <p className="mt-2 text-base leading-relaxed text-muted">{t("confirm.body")}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        <a href={draft.botUrl} target="_blank" rel="noopener noreferrer" className={BTN.wide}>
          {t("confirm.open")}
          <span className="flex size-11 items-center justify-center rounded-full bg-lime text-ink">
            <TelegramIcon />
          </span>
        </a>
        <div className="flex items-center justify-between gap-3 rounded-field bg-tile px-5 py-4 text-[15px]">
          <span className="flex items-center gap-2.5 text-ink-2" role="status" aria-live="polite">
            <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-alert-dot" />
            {t("confirm.waiting")}
          </span>
          <span className="text-lg font-extrabold tabular" aria-label={t("confirm.countdown", { time: formatMmSs(seconds) })}>
            {formatMmSs(seconds)}
          </span>
        </div>
      </div>
      <div className="flex flex-col gap-2 border-t border-line pt-5">
        <p className="text-[15px] font-semibold">{t("confirm.noTelegram")}</p>
        {phone ? (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className={`${BTN.soft} w-full`}>
            <Phone aria-hidden size={18} strokeWidth={2.4} /> {t("confirm.call", { phone })}
          </a>
        ) : (
          <p className="text-[15px] text-muted">{t("confirm.callNoPhone")}</p>
        )}
        <button type="button" onClick={onRestart} className={`${BTN.soft} w-full`}>
          {t("change")}
        </button>
      </div>
    </div>
  );
}
