"use client";

import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { hhmm } from "@/lib/admin/format";
import { shiftDate } from "@/lib/admin/params";
import { localMidnightMs } from "@/lib/admin/time-client";
import type { TimeWindow } from "@/lib/admin/timeline";
import { BUTTON, cx } from "../ui/styles";

const STEP_MINUTES = 15;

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
  const format = useFormatter();
  const href = (d: string) => (d === today ? base : `${base}?date=${d}`);
  const isToday = date === today;

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <nav aria-label={t("day")} className="flex items-center gap-1">
        <Link href={href(shiftDate(date, -1))} aria-label={t("prevDay")} className={cx(BUTTON.secondary, "w-11 px-0")}>
          ‹
        </Link>
        <span className="min-w-32 px-1 text-center">
          <span className="block text-sm font-semibold capitalize">
            {isToday ? t("today") : format.dateTime(localMidnightMs(date) + 12 * 3_600_000, { weekday: "long" })}
          </span>
          <span className="block text-xs text-muted">
            {format.dateTime(localMidnightMs(date) + 12 * 3_600_000, { day: "numeric", month: "long" })}
          </span>
        </span>
        <Link href={href(shiftDate(date, 1))} aria-label={t("nextDay")} className={cx(BUTTON.secondary, "w-11 px-0")}>
          ›
        </Link>
        {!isToday && (
          <Link href={base} className={BUTTON.ghost}>
            {t("today")}
          </Link>
        )}
      </nav>

      <div className="flex min-w-[260px] flex-1 items-center gap-3">
        <label htmlFor="floor-time" className="sr-only">
          {t("time")}
        </label>
        <output htmlFor="floor-time" className={cx("w-14 text-xl font-semibold tabular", !live && "text-green-800")}>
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
          className="h-11 flex-1 cursor-pointer accent-green-800"
        />
        {isToday && (
          <button
            type="button"
            onClick={() => onAt(null)}
            aria-pressed={live}
            className={cx(
              BUTTON.secondary,
              live && "border-success/40 bg-success-soft text-success hover:bg-success-soft",
            )}
          >
            {live && <span className="admin-pulse size-2 rounded-full bg-success" aria-hidden />}
            {t("now")}
          </button>
        )}
      </div>

      <div role="group" aria-label={t("view")} className="flex rounded-md bg-cream p-0.5">
        {(["map", "timeline"] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={view === v}
            onClick={() => onView(v)}
            className={cx(
              "h-10 rounded-sm px-3 text-sm font-semibold transition-colors",
              view === v ? "bg-surface text-ink shadow-[0_1px_3px_rgba(20,33,28,0.12)]" : "text-muted hover:text-ink",
            )}
          >
            {t(`views.${v}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
