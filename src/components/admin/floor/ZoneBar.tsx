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
      <div role="tablist" aria-label={t("zones")} className="no-scrollbar -mx-3 flex max-w-[calc(100%+1.5rem)] gap-1.5 overflow-x-auto px-3 md:mx-0 md:max-w-full md:flex-wrap md:px-0">
        {tabs.map((z) => (
          <button
            key={z.id}
            role="tab"
            type="button"
            aria-selected={current === z.id}
            onClick={() => onPick(z.id)}
            className={cx(
              "flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors",
              current === z.id ? "bg-coal text-white" : "bg-surface text-ink hover:bg-tile-strong",
            )}
          >
            {z.label}
            <span className={cx("text-xs font-medium", current === z.id ? "text-white/80" : "text-muted")}>
              {t("freeCount", { count: z.free })}
            </span>
          </button>
        ))}
      </div>
      <ul className="hidden flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium text-ink-2 xl:flex">
        {LEGEND.map((state) => (
          <li key={state} className="flex items-center gap-1.5">
            <i aria-hidden className={cx("block size-3.5 rounded-[5px] border-2", TABLE_STATE_DOT[state])} />
            {t(`state.${state}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
