"use client";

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
              "h-13 rounded-md border text-lg font-semibold transition-[background-color,border-color,transform] active:scale-[0.96]",
              value === n ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface hover:border-hairline-strong hover:bg-ivory",
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-md bg-ivory px-3 py-1.5">
        <span className="text-sm text-muted">{t("more")}</span>
        <span className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t("fewer")}
            disabled={current <= 1}
            onClick={() => onChange(Math.max(1, current - 1))}
            className="size-11 rounded-md border border-hairline bg-surface text-xl disabled:opacity-40"
          >
            −
          </button>
          <span className="w-8 text-center text-lg font-bold tabular">{current || "–"}</span>
          <button
            type="button"
            aria-label={t("moreOne")}
            disabled={current >= max}
            onClick={() => onChange(Math.min(max, current + 1))}
            className="size-11 rounded-md border border-hairline bg-surface text-xl disabled:opacity-40"
          >
            +
          </button>
        </span>
      </div>
    </div>
  );
}
