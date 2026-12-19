"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AddToCalendarLink } from "../AddToCalendarLink";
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

const primary =
  "flex h-14 w-full items-center justify-center gap-2.5 rounded-[14px] bg-green-800 px-5 text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-green-950 active:scale-[0.98]";
const secondary =
  "flex h-12 w-full items-center justify-center rounded-[14px] border border-hairline bg-surface px-5 text-[15px] font-semibold text-ink transition-colors hover:border-green-800/60";

function TelegramIcon() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.6-.6-.2L6.3 13.1l-4.8-1.5c-1-.3-1.1-1 .2-1.5L20.5 3c.9-.3 1.7.2 1.4 1.3Z" />
    </svg>
  );
}

function CheckBadge() {
  return (
    <span className="flex size-14 items-center justify-center rounded-full border border-gold bg-gold-soft">
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-green-800">
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}

/** "Confirm in Telegram" and its outcomes (SPEC-MVP 2, steps 3–6). */
export function ConfirmPanel({ draft, slug, restaurantName, address, phone, onRestart }: ConfirmPanelProps) {
  const t = useTranslations("Booking");
  const tc = useTranslations("Common");
  const phase = useDraftStatus(draft.bookingId);
  const seconds = useCountdown(draft.expiresAt);

  if (phase === "requested" || phase === "confirmed") {
    const confirmed = phase === "confirmed";
    const description = [tc("guests", { count: draft.partySize }), phone].filter(Boolean).join(" · ");
    return (
      <div className="flex flex-col gap-5" role="status">
        <CheckBadge />
        <div>
          <h3 className="font-display text-4xl leading-none font-semibold text-green-950">
            {confirmed ? t("done.confirmedTitle") : t("done.requestedTitle")}
          </h3>
          <p className="mt-2 text-[15px] font-semibold text-green-800">
            {restaurantName} · {draft.summary}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            {confirmed ? t("done.confirmedBody") : t("done.requestedBody")}
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <Link href="/me" className={primary}>
            {t("done.myBookings")}
          </Link>
          <AddToCalendarLink
            event={{
              uid: draft.bookingId,
              summary: t("calendarTitle", { name: restaurantName }),
              location: address,
              description,
              startsAt: draft.startsAt,
              endsAt: draft.endsAt,
            }}
            filename={`joyband-${slug}.ics`}
            label={t("done.addToCalendar")}
            className={`${secondary} gap-2`}
          />
        </div>
      </div>
    );
  }

  if (phase === "expired" || phase === "failed") {
    const expired = phase === "expired";
    return (
      <div className="flex flex-col gap-4" role="alert">
        <h3 className="font-display text-3xl leading-none font-semibold text-alert">
          {expired ? t("expired.title") : t("failed.title")}
        </h3>
        <p className="text-sm leading-relaxed text-muted">{expired ? t("expired.body") : t("failed.body")}</p>
        <button type="button" onClick={onRestart} className={primary}>
          {t("expired.again")}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-[18px] bg-green-950 p-4 text-ivory">
        <p className="font-display text-2xl leading-none font-semibold">{restaurantName}</p>
        <p className="mt-2 text-sm text-gold-soft">{draft.summary}</p>
      </div>
      <div>
        <h3 className="font-display text-3xl leading-none font-semibold text-green-950">{t("confirm.title")}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t("confirm.body")}</p>
      </div>
      <a href={draft.botUrl} target="_blank" rel="noopener noreferrer" className={primary}>
        <TelegramIcon />
        {t("confirm.open")}
      </a>
      <div className="flex items-center justify-between gap-3 rounded-[14px] bg-gold-soft px-4 py-3 text-sm">
        <span className="flex items-center gap-2 text-gold-deep" role="status" aria-live="polite">
          <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-gold-deep motion-reduce:animate-none" />
          {t("confirm.waiting")}
        </span>
        <span className="font-semibold text-gold-deep tabular" aria-label={t("confirm.countdown", { time: formatMmSs(seconds) })}>
          {formatMmSs(seconds)}
        </span>
      </div>
      <div className="border-t border-hairline pt-4 text-sm">
        <p className="font-semibold text-ink">{t("confirm.noTelegram")}</p>
        {phone ? (
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="mt-1 inline-flex min-h-11 items-center font-semibold text-green-800 underline-offset-4 hover:underline">
            {t("confirm.call", { phone })}
          </a>
        ) : (
          <p className="mt-1 text-muted">{t("confirm.callNoPhone")}</p>
        )}
      </div>
      <button type="button" onClick={onRestart} className={secondary}>
        {t("change")}
      </button>
    </div>
  );
}
