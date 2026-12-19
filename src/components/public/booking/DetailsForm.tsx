"use client";

import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Object3D } from "@/components/art/Object3D";
import { Notice } from "@/components/ui/Notice";
import { BTN, FIELD, PILL } from "@/components/ui/styles";
import { TelegramIcon } from "@/components/ui/TelegramIcon";

export interface DetailsValues {
  name: string;
  occasion: string;
  note: string;
  website: string;
}

interface DetailsFormProps {
  time: string;
  date: string;
  guests: string;
  occasions: { key: string; label: string }[];
  perks: Record<string, string>;
  holdMinutes: number;
  cancelCutoffHours: number;
  submitting: boolean;
  /** Inside the Mini App: the guest confirms here, no trip to the bot. */
  inApp?: boolean;
  /** Guest already has a verified Telegram phone on file (web or Mini App). */
  verified?: boolean;
  /** Pre-filled name from session or Telegram Mini App profile. */
  initialName?: string;
  /** Privacy-safe masked phone hint for returning signed-in guests. */
  maskedPhone?: string | null;
  error: string | null;
  /** Back to choosing the day and time. */
  onBack: () => void;
  onSubmit: (values: DetailsValues) => void;
}

/** Step 2 of the booking flow: name, occasion and note. No phone input: Telegram verifies it. */
export function DetailsForm({
  time,
  date,
  guests,
  occasions,
  perks,
  holdMinutes,
  cancelCutoffHours,
  submitting,
  inApp = false,
  verified = false,
  initialName = "",
  maskedPhone = null,
  error,
  onBack,
  onSubmit,
}: DetailsFormProps) {
  const t = useTranslations("Booking");
  const [occasion, setOccasion] = useState("");
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? initialName;
  const perk = occasion ? perks[occasion] : undefined;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSubmit({
      name: String(data.get("name") ?? ""),
      occasion,
      note: String(data.get("note") ?? ""),
      website: String(data.get("website") ?? ""),
    });
  }

  const submitLabel = submitting
    ? t("submitting")
    : inApp
      ? t("app.submit")
      : verified
        ? t("verifiedSubmit")
        : t("submit");

  const holdNote = verified
    ? t("verifiedHoldNote")
    : inApp
      ? t("app.holdNote", { minutes: holdMinutes })
      : t("holdNote", { minutes: holdMinutes });

  return (
    <form onSubmit={handleSubmit} className="flex animate-rise flex-col gap-6" aria-labelledby="details-title">
      <div className="relative isolate flex min-h-44 flex-col items-start justify-between gap-4 overflow-hidden rounded-lg bg-lime p-5">
        <div>
          <p className="text-[2.75rem] leading-none font-extrabold tracking-[-0.035em] tabular">{time}</p>
          <p className="mt-2 text-[15px] leading-snug font-semibold text-ink-2">
            {date}
            <br />
            {guests}
          </p>
        </div>
        <button type="button" onClick={onBack} className={`${PILL.base} ${PILL.off}`}>
          {t("change")}
        </button>
        <Object3D name="table" small sizes="180px" className="absolute right-3 bottom-4 -z-10 w-40" />
      </div>

      <h3 id="details-title" className="type-h3 -mb-2">
        {t("details")}
      </h3>

      <div className="flex flex-col gap-2">
        <label htmlFor="bk-name" className="text-[15px] font-semibold">
          {t("name")}
        </label>
        <input
          id="bk-name"
          name="name"
          required
          maxLength={80}
          autoComplete="given-name"
          value={name}
          onChange={(e) => setTypedName(e.target.value)}
          placeholder={t("namePlaceholder")}
          className={FIELD}
        />
      </div>

      <fieldset>
        <legend className="mb-2.5 text-[15px] font-semibold">{t("occasion")}</legend>
        <div className="flex flex-wrap gap-2">
          {[{ key: "", label: t("noOccasion") }, ...occasions].map((o) => {
            const active = occasion === o.key;
            return (
              <label
                key={o.key || "none"}
                className={`${PILL.base} has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-olive ${active ? PILL.on : PILL.offOnCard}`}
              >
                <input type="radio" name="occasion" value={o.key} checked={active} onChange={() => setOccasion(o.key)} className="sr-only" />
                {o.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      {perk && (
        <div className="flex animate-rise items-center gap-4 rounded-lg bg-lime-note p-4" aria-live="polite">
          <Object3D name="cake" small sizes="72px" className="w-16 shrink-0" />
          <p className="text-[15px] leading-snug">
            <span className="block text-sm text-muted">{t("perkIncluded")}</span>
            <span className="font-semibold">{perk}</span>
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="bk-note" className="text-[15px] font-semibold">
          {t("note")}
        </label>
        <textarea id="bk-note" name="note" rows={2} maxLength={300} placeholder={t("notePlaceholder")} className={`${FIELD} min-h-20 resize-y py-4`} />
      </div>

      {/* Honeypot: off-screen for people, tempting for bots (SPEC-MVP 2). */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="bk-website">{t("honeypot")}</label>
        <input id="bk-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {error && <Notice role="alert">{error}</Notice>}

      <div className="flex flex-col gap-3">
        {verified && (
          <div className="flex items-center justify-between gap-2 rounded-field bg-tile px-4 py-3 text-sm font-semibold text-ink-2">
            <span className="flex items-center gap-2">
              <CheckCircle2 aria-hidden size={18} strokeWidth={2.2} className="shrink-0 text-olive" />
              {t("verifiedNote")}
            </span>
            {maskedPhone && <span className="text-muted tabular">{maskedPhone}</span>}
          </div>
        )}
        <button type="submit" disabled={submitting} className={BTN.wide}>
          {submitLabel}
          <span className="flex size-11 items-center justify-center rounded-full bg-lime text-ink">
            <TelegramIcon />
          </span>
        </button>
        <p className="text-sm leading-relaxed text-muted">
          {holdNote} {t("cancelNote", { hours: cancelCutoffHours })}
        </p>
      </div>
    </form>
  );
}
