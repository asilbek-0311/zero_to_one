"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { formatDate } from "@/lib/admin/dates";
import { hhmm } from "@/lib/admin/format";
import { shiftDate } from "@/lib/admin/params";
import { localMidnightMs } from "@/lib/admin/time-client";
import type { TimeWindow } from "@/lib/admin/timeline";
import { BUTTON, SEGMENT, cx } from "../ui/styles";

const STEP_MINUTES = 15;
const arrow = "flex size-11 items-center justify-center rounded-full transition-colors hover:bg-tile";

interface Props {
  base: string;
  date: string;
  today: string;
  window: TimeWindow;
  at: number;
  live: boolean;
  view: "map" | "timeline";
  onAt: (value: number | null) => void;
  onView: (view: "map" | "timeline") => void;
}

/** Day switcher, the time scrubber ("now" by default) and the map/timeline toggle. */
export function FloorToolbar({ base, date, today, window, at, live, view, onAt, onView }: Props) {
  const t = useTranslations("Admin.floor");
  const locale = useLocale();
  const href = (d: string) => (d === today ? base : `${base}?date=${d}`);
  const isToday = date === today;
  const noon = localMidnightMs(date) + 12 * 3_600_000;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2.5 md:gap-x-4">
      <nav aria-label={t("day")} className="flex items-center gap-1 rounded-full bg-surface p-1">
        <Link href={href(shiftDate(date, -1))} aria-label={t("prevDay")} className={arrow}>
          <ChevronLeft aria-hidden size={22} strokeWidth={2.3} />
        </Link>
        <span className="min-w-22 text-center leading-tight md:min-w-28">
          <span className="block text-sm font-bold first-letter:uppercase">{isToday ? t("today") : formatDate(noon, "weekday", locale)}</span>
          <span className="block text-xs text-muted">{formatDate(noon, "dayMonth", locale)}</span>
        </span>
        <Link href={href(shiftDate(date, 1))} aria-label={t("nextDay")} className={arrow}>
          <ChevronRight aria-hidden size={22} strokeWidth={2.3} />
        </Link>
      </nav>
      {!isToday && (
        <Link href={base} className={BUTTON.white}>
          {t("today")}
        </Link>
      )}

      <div className="order-last flex w-full min-w-[260px] flex-1 items-center gap-3 md:order-none md:w-auto">
        <label htmlFor="floor-time" className="sr-only">
          {t("time")}
        </label>
        <output htmlFor="floor-time" className={cx("w-16 text-2xl font-extrabold tracking-[-0.03em] tabular", !live && "text-violet")}>
          {hhmm(at)}
        </output>
        <input
          id="floor-time"
          type="range"
          min={window.start}
          max={window.end}
          step={STEP_MINUTES * 60_000}
          value={Math.min(Math.max(at, window.start), window.end)}
          onChange={(e) => onAt(Number(e.target.value))}
          className="admin-range h-11 min-w-0 flex-1 cursor-pointer"
        />
        {isToday && (
          <button type="button" onClick={() => onAt(null)} aria-pressed={live} className={live ? BUTTON.outline : BUTTON.white}>
            {live && <span className="admin-pulse size-2.5 rounded-full bg-alert-dot" aria-hidden />}
            {t("now")}
          </button>
        )}
      </div>

      <div role="group" aria-label={t("view")} className={SEGMENT.trackOnPage}>
        {(["map", "timeline"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => onView(v)}
            className={cx(SEGMENT.item, "px-3 md:px-4", view === v ? SEGMENT.on : SEGMENT.off)}
          >
            {t(`views.${v}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
