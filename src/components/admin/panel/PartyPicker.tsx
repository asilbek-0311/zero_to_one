"use client";

import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { cx } from "../ui/styles";

const QUICK = [1, 2, 3, 4, 5, 6, 7, 8];

interface Props {
  value: number | null;
  onChange: (n: number) => void;
  max?: number;
}

/** "How many guests?" big buttons plus a stepper for larger parties. */
export function PartyPicker({ value, onChange, max = 40 }: Props) {
  const t = useTranslations("Admin.walkIn");
  const current = value ?? 0;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2" role="group" aria-label={t("howMany")}>
        {QUICK.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            className={cx(
              "h-14 rounded-md text-xl font-extrabold transition-[background-color,color,transform] active:scale-[0.96]",
              value === n ? "bg-coal text-white" : "bg-tile hover:bg-tile-strong",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-md bg-tile py-1.5 pr-1.5 pl-4">
        <span className="text-[15px] text-ink-2">{t("more")}</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t("fewer")}
            disabled={current <= 1}
            onClick={() => onChange(Math.max(1, current - 1))}
            className="flex size-11 items-center justify-center rounded-[14px] bg-surface hover:bg-tile-strong disabled:opacity-40"
          >
            <Minus aria-hidden size={18} strokeWidth={2.6} />
          </button>
          <span className="w-8 text-center text-xl font-extrabold tabular">{current || "–"}</span>
          <button
            type="button"
            aria-label={t("moreOne")}
            disabled={current >= max}
            onClick={() => onChange(Math.min(max, current + 1))}
            className="flex size-11 items-center justify-center rounded-[14px] bg-surface hover:bg-tile-strong disabled:opacity-40"
          >
            <Plus aria-hidden size={18} strokeWidth={2.6} />
          </button>
        </span>
      </div>
    </div>
  );
}
