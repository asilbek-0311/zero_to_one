"use client";

import { useTranslations } from "next-intl";
import type { TableState } from "@/lib/admin/floor-state";
import { TABLE_STATE_DOT, cx } from "../ui/styles";

export interface ZoneTab {
  id: string;
  label: string;
  free: number;
}

interface Props {
  tabs: ZoneTab[];
  current: string;
  onPick: (id: string) => void;
}

const LEGEND: TableState[] = ["free", "soon", "seated", "clearing", "late"];

/** Zone tabs with free counts, plus the colour legend (colour always paired with a word). */
export function ZoneBar({ tabs, current, onPick }: Props) {
  const t = useTranslations("Admin.floor");
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div role="tablist" aria-label={t("zones")} className="flex flex-wrap gap-1.5">
        {tabs.map((z) => (
          <button
            key={z.id}
            role="tab"
            type="button"
            aria-selected={current === z.id}
            onClick={() => onPick(z.id)}
            className={cx(
              "flex h-11 items-center gap-2 rounded-md border px-3.5 text-sm font-semibold transition-colors",
              current === z.id
                ? "border-green-800 bg-green-800 text-white"
                : "border-hairline bg-surface text-ink hover:border-hairline-strong hover:bg-ivory",
            )}
          >
            {z.label}
            <span className={cx("text-xs font-medium", current === z.id ? "text-white/75" : "text-muted")}>
              {t("freeCount", { count: z.free })}
            </span>
          </button>
        ))}
      </div>
      <ul className="hidden flex-wrap gap-x-3.5 gap-y-1 text-[13px] text-muted lg:flex">
        {LEGEND.map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <i aria-hidden className={cx("block size-3 rounded-[4px] border-[1.5px]", TABLE_STATE_DOT[state])} />
            {t(`state.${state}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
