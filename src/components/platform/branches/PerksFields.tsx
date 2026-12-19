"use client";

import { useTranslations } from "next-intl";
import { INPUT } from "@/components/admin/ui/styles";
import type { PerkDraft } from "@/lib/platform/branch-draft";

const LOCALES = ["uz", "ru", "en"] as const;
const EMPTY: PerkDraft = { uz: "", ru: "", en: "" };

interface Props {
  occasions: string[];
  perks: Record<string, PerkDraft>;
  onChange: (perks: Record<string, PerkDraft>) => void;
}

/** One perk per occasion the branch offers, written per language (shown on the guest page and booking). */
export function PerksFields({ occasions, perks, onChange }: Props) {
  const t = useTranslations("Platform.branch");
  const tx = useTranslations("Taxonomy");
  if (occasions.length === 0) return <p className="text-sm text-muted">{t("perksNoOccasions")}</p>;

  return (
    <div className="flex flex-col gap-3">
      {occasions.map((occasion) => {
        const perk = perks[occasion] ?? EMPTY;
        return (
          <fieldset key={occasion} className="grid gap-2 rounded-md border border-hairline bg-surface p-3 md:grid-cols-[140px_1fr_1fr_1fr] md:items-center">
            <legend className="sr-only">{tx(`occasion.${occasion}`)}</legend>
            <span aria-hidden className="text-sm font-semibold">
              {tx(`occasion.${occasion}`)}
            </span>
            {LOCALES.map((locale) => (
              <label key={locale} className="flex items-center gap-2">
                <span className="w-6 text-xs font-semibold text-muted uppercase">{locale}</span>
                <input
                  className={`${INPUT} text-sm`}
                  value={perk[locale]}
                  maxLength={200}
                  placeholder={t("perkPlaceholder")}
                  aria-label={`${tx(`occasion.${occasion}`)} · ${locale}`}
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
