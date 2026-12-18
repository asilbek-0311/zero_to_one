"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

export interface DetailsValues {
  name: string;
  occasion: string;
  note: string;
  website: string;
}

interface DetailsFormProps {
  summary: string;
  occasions: { key: string; label: string }[];
  perks: Record<string, string>;
  holdMinutes: number;
  cancelCutoffHours: number;
  submitting: boolean;
  error: string | null;
  onSubmit: (values: DetailsValues) => void;
}

const input =
  "h-12 w-full rounded-[12px] border border-hairline bg-surface px-3.5 text-base transition-colors placeholder:text-muted/80 hover:border-green-600/50 focus-visible:border-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-800/25";

/** Step 2 of the web flow: name, occasion and note. No phone: Telegram verifies it. */
export function DetailsForm({
  summary,
  occasions,
  perks,
  holdMinutes,
  cancelCutoffHours,
  submitting,
  error,
  onSubmit,
}: DetailsFormProps) {
  const t = useTranslations("Booking");
  const [occasion, setOccasion] = useState("");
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

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 border-t border-hairline pt-6" aria-labelledby="details-title">
      <div className="flex flex-col gap-0.5">
        <h3 id="details-title" className="text-[15px] font-semibold">
          {t("details")}
        </h3>
        <span className="text-sm font-semibold text-green-800 tabular">{summary}</span>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="bk-name" className="text-sm font-semibold">
          {t("name")}
        </label>
        <input
          id="bk-name"
          name="name"
          required
          maxLength={80}
          autoComplete="given-name"
          placeholder={t("namePlaceholder")}
          className={input}
        />
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("occasion")}</legend>
        <div className="flex flex-wrap gap-2">
          {[{ key: "", label: t("noOccasion") }, ...occasions].map((o) => {
            const active = occasion === o.key;
            return (
              <label
                key={o.key || "none"}
                className={`flex h-10 cursor-pointer items-center rounded-full border px-4 text-[13px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-green-800 ${
                  active ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface hover:border-green-800/60"
                }`}
              >
                <input
                  type="radio"
                  name="occasion"
                  value={o.key}
                  checked={active}
                  onChange={() => setOccasion(o.key)}
                  className="sr-only"
                />
                {o.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      {perk && (
        <p className="rounded-[16px] bg-gold-soft px-4 py-3 text-[13px] leading-relaxed" aria-live="polite">
          <span className="block font-semibold text-gold-deep">{t("perkIncluded")}</span>
          {perk}
        </p>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="bk-note" className="text-sm font-semibold">
          {t("note")}
        </label>
        <textarea
          id="bk-note"
          name="note"
          rows={2}
          maxLength={300}
          placeholder={t("notePlaceholder")}
          className={`${input} h-auto min-h-12 resize-y py-3`}
        />
      </div>

      {/* Honeypot: off-screen for people, tempting for bots (SPEC-MVP 2). */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="bk-website">{t("honeypot")}</label>
        <input id="bk-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      {error && (
        <p role="alert" className="rounded-[14px] bg-alert-soft px-4 py-3 text-sm text-alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex h-14 items-center justify-center rounded-[14px] bg-green-800 px-5 text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-green-950 active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
      >
        {submitting ? t("submitting") : t("submit")}
      </button>
      <p className="text-xs leading-relaxed text-muted">
        {t("holdNote", { minutes: holdMinutes })} {t("cancelNote", { hours: cancelCutoffHours })}
      </p>
    </form>
  );
}
