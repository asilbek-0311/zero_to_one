"use client";

import { useTranslations } from "next-intl";
import { firstName, hhmm } from "@/lib/admin/format";
import { hourTicks, layoutBars, percentOf, type TimeWindow } from "@/lib/admin/timeline";
import type { FloorBooking, FloorTable } from "@/lib/admin/types";
import { cx } from "../ui/styles";

const BAR_CLASS: Partial<Record<FloorBooking["status"], string>> = {
  pending: "border-hairline-strong bg-cream text-muted border-dashed",
  requested: "border-warning bg-warning-soft text-warning border-dashed",
  confirmed: "border-warning/70 bg-warning-soft text-ink",
  seated: "border-success bg-success-soft text-ink",
  clearing: "border-clearing bg-clearing-soft text-ink",
  completed: "border-hairline bg-cream text-muted",
  no_show: "border-alert/50 bg-alert-soft text-alert line-through",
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
    <div className="flex min-h-[320px] flex-1 flex-col overflow-auto rounded-lg border border-hairline bg-surface">
      <div className="min-w-[720px]">
        <div className="sticky top-0 z-10 grid grid-cols-[88px_1fr] border-b border-hairline bg-surface">
          <span className="px-3 py-2 text-xs font-semibold text-muted">{t("tableColumn")}</span>
          <div className="relative h-8">
            {ticks.map((tick) => (
              <span
                key={tick}
                className="absolute top-2 -translate-x-1/2 text-xs font-semibold text-muted tabular"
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
            <div key={table.id} className="grid grid-cols-[88px_1fr] border-b border-hairline/70 last:border-b-0">
              <button
                type="button"
                onClick={() => onPickTable(table.id)}
                className="flex h-14 flex-col items-start justify-center px-3 text-left transition-colors hover:bg-ivory"
              >
                <span className="text-sm font-bold">{table.label}</span>
                <span className="text-[11px] text-muted">{t("seats", { min: table.seatsMin, max: table.seatsMax })}</span>
              </button>
              <div className="relative h-14">
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    aria-hidden
                    className="absolute inset-y-0 w-px bg-hairline/60"
                    style={{ left: `${percentOf(window, tick)}%` }}
                  />
                ))}
                {now !== null && inside(now) && (
                  <span aria-hidden className="absolute inset-y-0 z-[5] w-0.5 bg-alert/80" style={{ left: `${percentOf(window, now)}%` }} />
                )}
                {inside(at) && (now === null || Math.abs(at - now) > 60_000) && (
                  <span
                    aria-hidden
                    className="absolute inset-y-0 z-[5] border-l-2 border-dashed border-green-800"
                    style={{ left: `${percentOf(window, at)}%` }}
                  />
                )}
                {bars.map(({ booking, left, width }) => (
                  <button
                    key={booking.id}
                    type="button"
                    onClick={() => onPickBooking(booking.id)}
                    title={`${booking.name ?? ""} · ${hhmm(booking.startsAt)}–${hhmm(booking.endsAt)}`}
                    className={cx(
                      "absolute top-2 bottom-2 flex items-center gap-1 overflow-hidden rounded-sm border px-2 text-left text-xs font-semibold whitespace-nowrap transition-[box-shadow,transform] hover:z-10 hover:-translate-y-px",
                      BAR_CLASS[booking.status] ?? "border-hairline bg-cream",
                      selectedBookingId === booking.id && "z-10 shadow-[0_0_0_3px_rgba(20,81,62,0.3)]",
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  >
                    <span className="truncate">{firstName(booking.name) || t("guest")}</span>
                    <span className="shrink-0 font-medium opacity-70">· {booking.partySize}</span>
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
