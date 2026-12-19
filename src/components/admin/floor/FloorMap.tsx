"use client";

import { Clock3 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Object3D } from "@/components/art/Object3D";
import type { TableStatus } from "@/lib/admin/floor-state";
import { firstName, hhmm } from "@/lib/admin/format";
import type { FloorTable } from "@/lib/admin/types";
import { TABLE_STATE_CLASS, cx } from "../ui/styles";
import { Chairs } from "./Chairs";

export interface MapTable {
  table: FloorTable;
  status: TableStatus;
  /** In move mode: true = valid target, false = not allowed, null = not moving. */
  moveTarget: boolean | null;
}

interface FloorMapProps {
  items: MapTable[];
  selectedTableId: string | null;
  onPick: (item: MapTable) => void;
}

const PAD = 34;

/** The floor plan: tables placed on the 0–1000 grid, scaled to fit the zone. */
export function FloorMap({ items, selectedTableId, onPick }: FloorMapProps) {
  const t = useTranslations("Admin.floor");
  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-5 rounded-lg bg-surface p-8 text-center text-base text-muted">
        <Object3D name="armchair" sizes="160px" className="w-36" />
        {t("noTables")}
      </div>
    );
  }

  const minX = Math.min(...items.map((i) => i.table.x)) - PAD;
  const minY = Math.min(...items.map((i) => i.table.y)) - PAD;
  const maxX = Math.max(...items.map((i) => i.table.x + i.table.w)) + PAD;
  const maxY = Math.max(...items.map((i) => i.table.y + i.table.h)) + PAD;
  const width = maxX - minX;
  const height = maxY - minY;
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;

  return (
    // m-auto on the plan (not items-center here): centring a plan taller than the box would cut off its first row.
    <div className="flex min-h-[340px] flex-1 overflow-auto rounded-lg bg-surface p-4 md:p-6">
      <div
        className="relative m-auto w-full min-w-[760px] shrink-0 md:min-w-0 md:shrink"
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc((100dvh - 260px) * ${width / height})` }}
      >
        {items.map((item) => {
          const { table, status, moveTarget } = item;
          const selected = selectedTableId === table.id;
          const lines = tableLines(item, t);
          const round = table.shape === "round";
          return (
            <button
              key={table.id}
              type="button"
              onClick={() => onPick(item)}
              aria-label={`${t("table", { label: table.label })}, ${t("seats", { min: table.seatsMin, max: table.seatsMax })}, ${lines.who}, ${lines.sub}`}
              aria-pressed={selected}
              className={cx(
                "group absolute text-center transition-[transform,opacity] duration-150 hover:z-10 hover:scale-[1.04] active:scale-[0.98]",
                round ? "rounded-full" : "rounded-md",
                (moveTarget === false || !table.isActive) && "opacity-35",
                selected && "z-10",
              )}
              style={{
                left: pct(table.x - minX, width),
                top: pct(table.y - minY, height),
                width: pct(table.w, width),
                height: pct(table.h, height),
              }}
            >
              <Chairs table={table} state={moveTarget === true ? "soon" : status.state} />
              <span
                className={cx(
                  "absolute inset-0 flex flex-col items-center justify-center overflow-hidden border-2",
                  round ? "rounded-full px-0.5" : "gap-0.5 rounded-md px-1.5",
                  moveTarget === true ? "border-lime bg-lime text-ink" : TABLE_STATE_CLASS[status.state],
                  selected && "shadow-[0_0_0_3px_var(--color-surface),0_0_0_7px_var(--color-lime)]",
                )}
              >
                <span className="text-base leading-none font-extrabold">{table.label}</span>
                <span className="max-w-full truncate text-[13px] leading-tight font-semibold">{lines.who}</span>
                <span className={cx("max-w-full truncate leading-tight opacity-80", round ? "text-[11px] tracking-tight" : "text-xs")}>{lines.sub}</span>
              </span>
              {status.overdue && (
                <span aria-hidden="true" className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full bg-alert-dot text-ink">
                  <Clock3 size={15} strokeWidth={2.6} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

type T = ReturnType<typeof useTranslations<"Admin.floor">>;

/** First name and a short "when" line (SPEC 6.3: "at 19:50", "leaves ~21:30", "until 21:00"). */
export function tableLines({ table, status, moveTarget }: MapTable, t: T): { who: string; sub: string } {
  if (moveTarget === true) return { who: t("moveHere"), sub: t("seatsShort", { max: table.seatsMax }) };
  const b = status.booking;
  const name = firstName(b?.name ?? null) || t("guest");
  switch (status.state) {
    case "seated":
      return { who: name, sub: status.overdue ? t("overdue") : t("leaves", { time: hhmm(b!.endsAt) }) };
    case "clearing":
      return { who: t("state.clearing"), sub: name };
    case "late":
      return { who: name, sub: t("lateBy", { minutes: status.lateMinutes }) };
    case "soon":
      return { who: name, sub: t("at", { time: hhmm(b!.startsAt) }) };
    case "booked":
      return { who: name, sub: `${hhmm(b!.startsAt)}–${hhmm(b!.endsAt)}` };
    default:
      return {
        who: t("state.free"),
        sub: status.next ? t("until", { time: hhmm(status.next.startsAt) }) : t("allEvening"),
      };
  }
}
