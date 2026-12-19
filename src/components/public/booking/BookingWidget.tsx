"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { createDraftAction, getSlotsAction } from "@/app/[locale]/r/[slug]/actions";
import { ConfirmPanel } from "./ConfirmPanel";
import { DetailsForm, type DetailsValues } from "./DetailsForm";
import type { BookingWidgetProps, DraftInfo } from "./types";

type SlotState = { kind: "ready"; times: string[] } | { kind: "loading" } | { kind: "error" };

const pill = "transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]";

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
  const [error, setError] = useState<string | null>(null);
  const [submitting, startSubmit] = useTransition();
  const request = useRef(0);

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
    startSubmit(async () => {
      try {
        const result = await createDraftAction({ slug: props.slug, date, time, party: String(party), ...values });
        if (!result.ok) {
          setError(t(`errors.${result.code}`));
          if (result.code === "slot_unavailable") void loadSlots(date, party);
          return;
        }
        setDraft({
          bookingId: result.bookingId,
          botUrl: result.botUrl,
          expiresAt: result.expiresAt,
          startsAt: result.startsAt,
          endsAt: result.endsAt,
          partySize: party,
          summary: t("summary", { date: dateLabel, time, guests: tc("guests", { count: party }) }),
        });
      } catch {
        setError(t("errors.generic"));
      }
    });
  }

  if (draft) {
    return (
      <ConfirmPanel
        key={draft.bookingId}
        draft={draft}
        slug={props.slug}
        restaurantName={props.restaurantName}
        address={props.address}
        phone={props.phone}
        onRestart={() => {
          const bookingId = draft.bookingId;
          setDraft(null);
          setSlots({ kind: "loading" });
          setTime(null);
          void fetch(`/api/bookings/${bookingId}/status`, { method: "DELETE" })
            .catch(() => undefined)
            .finally(() => void loadSlots(date, party));
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3 rounded-[16px] border border-hairline bg-surface px-4 py-2.5">
        <span id="party-label" className="text-[15px] font-semibold">
          {t("party")}
        </span>
        <div role="group" aria-labelledby="party-label" className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => changeParty(party - 1)}
            disabled={party <= 1}
            aria-label={t("fewer")}
            className={`${pill} size-11 rounded-[12px] border border-hairline bg-surface text-xl hover:border-green-800 disabled:opacity-40`}
          >
            −
          </button>
          <output aria-live="polite" className="w-8 text-center font-display text-3xl leading-none font-semibold tabular">
            {party}
          </output>
          <button
            type="button"
            onClick={() => changeParty(party + 1)}
            disabled={party >= props.maxParty}
            aria-label={t("more")}
            className={`${pill} size-11 rounded-[12px] border border-hairline bg-surface text-xl hover:border-green-800 disabled:opacity-40`}
          >
            +
          </button>
        </div>
      </div>
      {party >= props.maxParty && <p className="-mt-4 text-xs text-muted">{t("partyMax", { max: props.maxParty })}</p>}

      <fieldset className="min-w-0">
        <legend className="mb-2.5 text-[15px] font-semibold">{t("date")}</legend>
        <div className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 md:-mx-1 md:px-1">
          {props.dates.map((d) => {
            const active = d.value === date;
            return (
              <button
                key={d.value}
                type="button"
                onClick={() => changeDate(d.value)}
                aria-pressed={active}
                aria-label={d.label}
                className={`${pill} flex h-[70px] w-[62px] shrink-0 snap-start flex-col items-center justify-center gap-0.5 rounded-[16px] border ${
                  active ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface text-ink hover:border-green-800/60"
                }`}
              >
                <span className="max-w-full truncate px-1 text-[11px]">{d.top}</span>
                <span className="font-display text-[26px] leading-none font-semibold tabular">{d.day}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0" aria-busy={slots.kind === "loading"}>
        <legend className="mb-2.5 text-[15px] font-semibold">{t("time")}</legend>
        <div aria-live="polite">
          {slots.kind === "loading" && <p className="py-3 text-sm text-muted">{t("loadingSlots")}</p>}
          {slots.kind === "error" && (
            <div className="flex items-center justify-between gap-3 rounded-[14px] bg-alert-soft px-4 py-3 text-sm text-alert">
              <span>{t("slotsError")}</span>
              <button type="button" onClick={() => void loadSlots(date, party)} className="h-10 rounded-[10px] border border-alert px-3 font-semibold">
                {t("retry")}
              </button>
            </div>
          )}
          {slots.kind === "ready" && slots.times.length === 0 && (
            <p className="rounded-[14px] border border-dashed border-hairline px-4 py-4 text-sm leading-relaxed text-muted">{t("noSlots")}</p>
          )}
        </div>
        {slots.kind === "ready" && slots.times.length > 0 && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3">
            {slots.times.map((slot) => {
              const active = slot === time;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setTime(active ? null : slot)}
                  aria-pressed={active}
                  className={`${pill} h-12 rounded-[14px] border text-[15px] font-semibold tabular ${
                    active ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface text-ink hover:border-green-800 hover:text-green-800"
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      {time && slots.kind === "ready" && (
        <DetailsForm
          summary={t("summary", { date: dateLabel, time, guests: tc("guests", { count: party }) })}
          occasions={props.occasions}
          perks={props.perks}
          holdMinutes={props.holdMinutes}
          cancelCutoffHours={props.cancelCutoffHours}
          submitting={submitting}
          error={error}
          onSubmit={submit}
        />
      )}
      {!time && error && (
        <p role="alert" className="rounded-[14px] bg-alert-soft px-4 py-3 text-sm text-alert">
          {error}
        </p>
      )}
      {props.phone && (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-hairline pt-4 text-sm">
          <span className="text-muted">{t("confirm.noTelegram")}</span>
          <a
            href={`tel:${props.phone.replace(/[^\d+]/g, "")}`}
            className="inline-flex min-h-11 items-center font-semibold text-green-800 underline-offset-4 hover:underline"
          >
            {t("confirm.call", { phone: props.phone })}
          </a>
        </div>
      )}
    </div>
  );
}
