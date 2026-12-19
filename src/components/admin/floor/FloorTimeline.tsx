"use client";

import { UsersRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { firstName, hhmm } from "@/lib/admin/format";
import { hourTicks, layoutBars, percentOf, type TimeWindow } from "@/lib/admin/timeline";
import type { FloorBooking, FloorTable } from "@/lib/admin/types";
import { cx } from "../ui/styles";

const BAR_CLASS: Partial<Record<FloorBooking["status"], string>> = {
  pending: "bg-tile text-muted",
  requested: "bg-orchid-soft text-ink",
  confirmed: "bg-orchid text-ink",
  seated: "bg-plum text-white",
  clearing: "bg-clearing-soft text-clearing",
  completed: "bg-tile text-muted",
  no_show: "bg-alert-soft text-alert line-through",
};

interface FloorTimelineProps {
  tables: FloorTable[];
  bookings: FloorBooking[];
  window: TimeWindow;
  at: number;
  now: number | null;
  selectedBookingId: string | null;
  onPickBooking: (id: string) => void;
  onPickTable: (id: string) => void;
}

/** Today's plan per table: who sits where and when, with "now" and the scrubber time marked. */
export function FloorTimeline(props: FloorTimelineProps) {
  const { tables, bookings, window, at, now, selectedBookingId, onPickBooking, onPickTable } = props;
  const t = useTranslations("Admin.floor");
  const ticks = hourTicks(window);
  const inside = (v: number) => v >= window.start && v <= window.end;
  const visible = bookings.filter((b) => b.status !== "cancelled" && b.status !== "declined" && b.status !== "expired");

  return (
    <div className="flex min-h-[320px] flex-1 flex-col overflow-auto rounded-lg bg-surface">
      <div className="min-w-[720px]">
        <div className="sticky top-0 z-10 grid grid-cols-[104px_1fr] border-b border-line bg-surface">
          <span className="px-4 py-3 text-[13px] text-muted">{t("tableColumn")}</span>
          <div className="relative h-11">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute top-3 -translate-x-1/2 text-[13px] font-semibold text-ink-2 tabular"
                style={{ left: `${percentOf(window, tick)}%` }}
              >
                {hhmm(tick)}
              </span>
            ))}
          </div>
        </div>
        {tables.map((table) => {
          const bars = layoutBars(
            visible.filter((b) => b.tableId === table.id),
            window,
          );
          return (
            <div key={table.id} className="grid grid-cols-[104px_1fr] border-b border-line last:border-b-0">
              <button
                type="button"
                onClick={() => onPickTable(table.id)}
                className="flex h-15 flex-col items-start justify-center px-4 text-left transition-colors hover:bg-tile"
              >
                <span className="text-[15px] font-extrabold">{table.label}</span>
                <span className="text-xs text-muted">{t("seats", { min: table.seatsMin, max: table.seatsMax })}</span>
              </button>
              <div className="relative h-15">
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    aria-hidden
                    className="absolute inset-y-0 w-px bg-line"
                    style={{ left: `${percentOf(window, tick)}%` }}
                  />
                ))}
                {now !== null && inside(now) && (
                  <span aria-hidden className="absolute inset-y-0 z-[5] w-1 -translate-x-1/2 rounded-full bg-alert-dot" style={{ left: `${percentOf(window, now)}%` }} />
                )}
                {inside(at) && (now === null || Math.abs(at - now) > 60_000) && (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 z-[5] w-0.5 bg-plum"
                    style={{ left: `${percentOf(window, at)}%` }}
                  />
                )}
                {bars.map(({ booking, left, width }) => (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => onPickBooking(booking.id)}
                    title={`${booking.name ?? t("guest")}, ${hhmm(booking.startsAt)}–${hhmm(booking.endsAt)}`}
                    className={cx(
                      "absolute top-2 bottom-2 flex items-center gap-1 overflow-hidden rounded-sm px-3 text-left text-[13px] font-semibold whitespace-nowrap transition-[box-shadow,transform] hover:z-10 hover:-translate-y-px",
                      BAR_CLASS[booking.status] ?? "bg-tile",
                      selectedBookingId === booking.id && "z-10 shadow-[0_0_0_2px_var(--color-surface),0_0_0_5px_var(--color-violet)]",
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    <span className="truncate">{firstName(booking.name) || t("guest")}</span>
                    <span className="flex shrink-0 items-center gap-0.5 font-medium opacity-80">
                      <UsersRound aria-hidden size={13} strokeWidth={2.4} />
                      {booking.partySize}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
