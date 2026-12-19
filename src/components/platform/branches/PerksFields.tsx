"use client";

import { INPUT_ON_PAGE } from "@/components/admin/ui/styles";
import type { PerkDraft } from "@/lib/platform/branch-draft";

const LOCALES = ["uz", "ru", "en"] as const;
const LOCALE_LABEL: Record<(typeof LOCALES)[number], string> = { uz: "Oʻz", ru: "Рус", en: "En" };
const EMPTY: PerkDraft = { uz: "", ru: "", en: "" };

export interface PerksLabels {
  /** Shown when no occasion is ticked. */
  none: string;
  placeholder: string;
  /** Occasion key -> display name. */
  occasion: Record<string, string>;
}

interface Props {
  occasions: string[];
  perks: Record<string, PerkDraft>;
  onChange: (perks: Record<string, PerkDraft>) => void;
  labels: PerksLabels;
}

/**
 * One perk per occasion the branch offers, written per language (shown on
 * the guest page and booking). Labels come from the caller, so /platform and
 * the staff app can each use their own message namespaces.
 */
export function PerksFields({ occasions, perks, onChange, labels }: Props) {
  if (occasions.length === 0) return <p className="text-[15px] text-muted">{labels.none}</p>;

  return (
    <div className="flex flex-col gap-3">
      {occasions.map((occasion) => {
        const perk = perks[occasion] ?? EMPTY;
        const name = labels.occasion[occasion] ?? occasion;
        return (
          <fieldset key={occasion} className="grid gap-2 rounded-md bg-tile p-4 md:grid-cols-[140px_1fr_1fr_1fr] md:items-center">
            <legend className="sr-only">{name}</legend>
            <span aria-hidden className="text-sm font-semibold">
              {name}
            </span>
            {LOCALES.map((locale) => (
              <label key={locale} className="flex items-center gap-2">
                <span className="w-8 text-[13px] font-semibold text-muted">{LOCALE_LABEL[locale]}</span>
                <input
                  className={`${INPUT_ON_PAGE} text-sm`}
                  value={perk[locale]}
                  maxLength={200}
                  placeholder={labels.placeholder}
                  aria-label={`${name}, ${LOCALE_LABEL[locale]}`}
                  onChange={(e) => onChange({ ...perks, [occasion]: { ...perk, [locale]: e.target.value } })}
                />
              </label>
            ))}
          </fieldset>
        );
      })}
    </div>
  );
}
