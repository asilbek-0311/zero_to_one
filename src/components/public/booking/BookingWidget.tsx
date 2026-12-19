"use client";

import { Minus, Phone, Plus, RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { confirmDraftInApp, createDraftAction, getSlotsAction, releaseDraftInApp } from "@/app/[locale]/r/[slug]/actions";
import { useMiniApp } from "@/components/telegram/TelegramWebAppProvider";
import { Notice } from "@/components/ui/Notice";
import { BTN } from "@/components/ui/styles";
import { visitSource } from "@/lib/visits/source";
import { ConfirmPanel } from "./ConfirmPanel";
import { DetailsForm, type DetailsValues } from "./DetailsForm";
import { DraftDone } from "./DraftOutcome";
import { InAppConfirmPanel } from "./InAppConfirmPanel";
import { StepBar } from "./StepBar";
import type { BookingWidgetProps, DraftInfo } from "./types";

type SlotState = { kind: "ready"; times: string[] } | { kind: "loading" } | { kind: "error" };
type SettledBooking = { status: "requested" | "confirmed"; draft: DraftInfo };

const press = "transition-[background-color,color,transform] duration-150 active:scale-[0.96]";
const stepper = `${press} flex size-12 items-center justify-center rounded-[20px] bg-surface hover:bg-tile-strong disabled:opacity-40`;

/** First hour of the evening list; times after midnight belong to the same evening. */
const EVENING_FROM = 17;
const NIGHT_UNTIL = 5;

/** Long days read better as two short lists: daytime, then evening. */
function splitByEvening(times: readonly string[]): { key: "day" | "evening"; times: string[] }[] {
  const isEvening = (time: string) => {
    const hour = Number(time.slice(0, 2));
    return hour >= EVENING_FROM || hour < NIGHT_UNTIL;
  };
  return [
    { key: "day" as const, times: times.filter((x) => !isEvening(x)) },
    { key: "evening" as const, times: times.filter(isEvening) },
  ].filter((part) => part.times.length > 0);
}

export function BookingWidget(props: BookingWidgetProps) {
  const t = useTranslations("Booking");
  const tc = useTranslations("Common");
  const [party, setParty] = useState(props.initialParty);
  const [date, setDate] = useState(props.initialDate);
  const [time, setTime] = useState<string | null>(
    props.initialTime && props.initialTimes.includes(props.initialTime) ? props.initialTime : null,
  );
  const [slots, setSlots] = useState<SlotState>({ kind: "ready", times: props.initialTimes });
  const [draft, setDraft] = useState<DraftInfo | null>(null);
  const [settled, setSettled] = useState<SettledBooking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const request = useRef(0);

  // Signed in through the Mini App, on a Telegram that can share the contact (6.9+): skip the deep link.
  const miniApp = useMiniApp();
  const inApp = miniApp.status === "signed_in" && Boolean(miniApp.webApp?.requestContact) && miniApp.webApp?.isVersionAtLeast("6.9") === true;
  const hasVerifiedPhone = Boolean(miniApp.user?.hasPhone || props.initialUser?.hasPhone);
  const verifiedWeb = !inApp && Boolean(props.initialUser?.hasPhone);
  const instantConfirm = (inApp && hasVerifiedPhone) || verifiedWeb;
  const initialName = props.initialUser?.name || miniApp.user?.firstName || "";

  // Each step replaces the one before it in the same card, so bring the card
  // back to its top and move focus along (not on first render).
  const step = settled || draft ? 3 : time ? 2 : 1;
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const card = document.getElementById("book");
    card?.scrollTo({ top: 0 });
    if (card && card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start" });
    document.getElementById("book-title")?.focus({ preventScroll: true });
  }, [step]);

  const dateLabel = props.dates.find((d) => d.value === date)?.label ?? date;

  async function loadSlots(nextDate: string, nextParty: number) {
    const id = ++request.current;
    setSlots({ kind: "loading" });
    setTime(null);
    try {
      const result = await getSlotsAction({ slug: props.slug, date: nextDate, party: nextParty });
      if (id !== request.current) return; // a newer request superseded this one
      setSlots(result.ok ? { kind: "ready", times: result.times } : { kind: "error" });
    } catch {
      if (id === request.current) setSlots({ kind: "error" });
    }
  }

  function changeParty(next: number) {
    if (next < 1 || next > props.maxParty) return;
    setParty(next);
    setError(null);
    void loadSlots(date, next);
  }

  function changeDate(next: string) {
    setDate(next);
    setError(null);
    void loadSlots(next, party);
  }

  function submit(values: DetailsValues) {
    if (!time) return;
    setError(null);
    const chosenTime = time;
    // First-time web guest: open Telegram synchronously inside the click so
    // popup blockers allow it, removing the extra click on Step 3.
    const needsDeepLink = !inApp && !verifiedWeb;
    const tab = needsDeepLink ? window.open("about:blank", "_blank") : null;

    startSubmit(async () => {
      try {
        const result = await createDraftAction({ slug: props.slug, date, time: chosenTime, party: String(party), from: visitSource(), ...values });
        if (!result.ok) {
          tab?.close();
          setError(t(`errors.${result.code}`));
          if (result.code === "slot_unavailable") void loadSlots(date, party);
          return;
        }
        const nextDraft: DraftInfo = {
          bookingId: result.bookingId,
          botUrl: result.botUrl,
          expiresAt: result.expiresAt,
          startsAt: result.startsAt,
          endsAt: result.endsAt,
          partySize: party,
          dateLabel,
          time: chosenTime,
          guestName: values.name.trim(),
          summary: t("summary", { date: dateLabel, time: chosenTime, guests: tc("guests", { count: party }) }),
          bound: result.bound,
        };

        // Already-verified guest (Mini App with phone on file, or returning signed-in web user):
        // confirm right here in one step without flashing Step 3 or opening Telegram.
        if (instantConfirm && result.bound) {
          const confirmed = await confirmDraftInApp({ bookingId: result.bookingId });
          if (confirmed.ok) {
            tab?.close();
            miniApp.webApp?.HapticFeedback?.notificationOccurred("success");
            setSettled({
              status: confirmed.status,
              draft: { ...nextDraft, bookingId: confirmed.bookingId },
            });
            return;
          }
          if (confirmed.reason === "booking_limit") {
            tab?.close();
            miniApp.webApp?.HapticFeedback?.notificationOccurred("error");
            setError(t("app.bookingLimit"));
            return;
          }
          if (confirmed.reason === "slot_taken") {
            tab?.close();
            setError(t("errors.slot_unavailable"));
            void loadSlots(date, party);
            return;
          }
          // Fall through to Step 3 (e.g. phone_required) if server still needs contact.
        }

        if (tab) {
          try {
            tab.opener = null;
            tab.location.href = result.botUrl;
          } catch {
            tab.close();
          }
        }
        setDraft(nextDraft);
      } catch {
        tab?.close();
        setError(t("errors.generic"));
      }
    });
  }

  if (settled) {
    return (
      <DraftDone
        confirmed={settled.status === "confirmed"}
        draft={settled.draft}
        slug={props.slug}
        restaurantName={props.restaurantName}
        address={props.address}
        phone={props.phone}
        lat={props.lat}
        lng={props.lng}
        onRestart={() => {
          setSettled(null);
          setTime(null);
          void loadSlots(date, party);
        }}
      />
    );
  }

  if (draft) {
    const confirmInApp = inApp && draft.bound;
    const restart = () => {
      const bookingId = draft.bookingId;
      setDraft(null);
      setSlots({ kind: "loading" });
      setTime(null);
      // In Telegram's iframe the path-scoped draft cookie is not sent: release through the session.
      const release = confirmInApp
        ? releaseDraftInApp({ bookingId })
        : fetch(`/api/bookings/${bookingId}/status`, { method: "DELETE" });
      void release.catch(() => undefined).finally(() => void loadSlots(date, party));
    };
    const Panel = confirmInApp ? InAppConfirmPanel : ConfirmPanel;
    return (
      <Panel
        key={draft.bookingId}
        draft={draft}
        slug={props.slug}
        restaurantName={props.restaurantName}
        address={props.address}
        phone={props.phone}
        lat={props.lat}
        lng={props.lng}
        onRestart={restart}
      />
    );
  }

  if (time && slots.kind === "ready") {
    return (
      <div className="flex flex-col gap-6">
        <StepBar step={2} />
        <DetailsForm
          time={time}
          date={dateLabel}
          guests={tc("guests", { count: party })}
          occasions={props.occasions}
          perks={props.perks}
          holdMinutes={props.holdMinutes}
          cancelCutoffHours={props.cancelCutoffHours}
          submitting={submitting}
          inApp={inApp}
          verified={instantConfirm}
          initialName={initialName}
          maskedPhone={props.initialUser?.maskedPhone ?? null}
          error={error}
          onBack={() => {
            setError(null);
            setTime(null);
          }}
          onSubmit={submit}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StepBar step={1} />

      <div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-tile py-2.5 pr-2.5 pl-5">
          <span id="party-label" className="text-base leading-tight font-bold">
            {t("party")}
          </span>
          <div role="group" aria-labelledby="party-label" className="flex items-center gap-1">
            <button type="button" onClick={() => changeParty(party - 1)} disabled={party <= 1} aria-label={t("fewer")} className={stepper}>
              <Minus aria-hidden size={20} strokeWidth={2.6} />
            </button>
            <output aria-live="polite" className="w-10 text-center text-xl font-extrabold tabular">
              {party}
            </output>
            <button
              type="button"
              onClick={() => changeParty(party + 1)}
              disabled={party >= props.maxParty}
              aria-label={t("more")}
              className={stepper}
            >
              <Plus aria-hidden size={20} strokeWidth={2.6} />
            </button>
          </div>
        </div>
        {party >= props.maxParty && <p className="mt-2 px-1 text-sm text-muted">{t("partyMax", { max: props.maxParty })}</p>}
      </div>

      <fieldset className="min-w-0">
        <legend className="type-h3 mb-3">{t("date")}</legend>
        <div className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 sm:-mx-7 sm:scroll-px-7 sm:px-7">
          {props.dates.map((d) => {
            const active = d.value === date;
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => changeDate(d.value)}
                aria-pressed={active}
                aria-label={d.label}
                className={`${press} flex h-23 w-16 shrink-0 snap-start flex-col items-center justify-center gap-1.5 rounded-full ${
                  active ? "bg-coal text-white" : "bg-tile text-ink hover:bg-tile-strong"
                }`}
              >
                <span className={`max-w-full truncate px-1 text-xs font-medium ${active ? "text-white/85" : "text-muted"}`}>{d.top}</span>
                <span className="text-[1.375rem] leading-none font-extrabold tabular">{d.day}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0" aria-busy={slots.kind === "loading"}>
        <legend className="type-h3 mb-3">{t("time")}</legend>
        <div aria-live="polite">
          {slots.kind === "loading" && (
            <>
              <p className="sr-only">{t("loadingSlots")}</p>
              <div aria-hidden="true" className="grid grid-cols-4 gap-2">
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="h-12 animate-pulse rounded-full bg-tile" />
                ))}
              </div>
            </>
          )}
          {slots.kind === "error" && (
            <div className="flex flex-col items-start gap-3">
              <Notice>{t("slotsError")}</Notice>
              <button type="button" onClick={() => void loadSlots(date, party)} className={BTN.soft}>
                <RotateCw aria-hidden size={18} strokeWidth={2.4} /> {t("retry")}
              </button>
            </div>
          )}
          {slots.kind === "ready" && slots.times.length === 0 && (
            <p className="rounded-lg bg-tile p-5 text-[15px] leading-relaxed text-ink-2">{t("noSlots")}</p>
          )}
        </div>
        {slots.kind === "ready" && slots.times.length > 0 && (
          <div className="flex flex-col gap-4">
            {splitByEvening(slots.times).map(({ key, times }) => (
              <div key={key} className="flex flex-col gap-2">
                <p className="text-sm text-muted">{t(`part.${key}`)}</p>
                <div className="grid grid-cols-4 gap-2">
                  {times.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setError(null);
                        setTime(slot);
                      }}
                      className={`${press} h-12 rounded-full bg-tile text-[15px] font-semibold text-ink tabular hover:bg-coal hover:text-white`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </fieldset>

      {error && <Notice role="alert">{error}</Notice>}

      {props.phone && (
        <div className="flex flex-col gap-2 border-t border-line pt-5">
          <p className="text-[15px] font-semibold">{t("confirm.noTelegram")}</p>
          <a href={`tel:${props.phone.replace(/[^\d+]/g, "")}`} className={`${BTN.soft} w-full`}>
            <Phone aria-hidden size={18} strokeWidth={2.4} /> {t("confirm.call", { phone: props.phone })}
          </a>
        </div>
      )}
    </div>
  );
}
