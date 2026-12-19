"use client";

import { useTranslations } from "next-intl";
import type { TableStatus } from "@/lib/admin/floor-state";
import { firstName, hhmm } from "@/lib/admin/format";
import type { FloorTable } from "@/lib/admin/types";
import { TABLE_STATE_CLASS, cx } from "../ui/styles";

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

const PAD = 30;

/** The floor plan: tables placed on the 0–1000 grid, scaled to fit the zone. */
export function FloorMap({ items, selectedTableId, onPick }: FloorMapProps) {
  const t = useTranslations("Admin.floor");
  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-hairline bg-surface p-8 text-center text-sm text-muted">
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
    <div className="admin-floor-grid flex min-h-[320px] flex-1 items-center justify-center overflow-auto rounded-lg border border-hairline bg-surface p-4">
      <div
        className="relative w-full"
        style={{ aspectRatio: `${width} / ${height}`, maxWidth: `calc((100dvh - 260px) * ${width / height})` }}
      >
        {items.map((item) => {
          const { table, status, moveTarget } = item;
          const selected = selectedTableId === table.id;
          const lines = tableLines(item, t);
          return (
            <button
              key={table.id}
              type="button"
              onClick={() => onPick(item)}
              aria-label={`${t("table", { label: table.label })}, ${t("seats", { min: table.seatsMin, max: table.seatsMax })}, ${lines.who}, ${lines.sub}`}
              aria-pressed={selected}
              className={cx(
                "absolute flex flex-col items-center justify-center gap-0.5 overflow-hidden border-2 px-1.5 text-center text-ink transition-[box-shadow,transform,opacity] duration-150 hover:z-10 hover:scale-[1.04] active:scale-[0.98]",
                table.shape === "round" ? "rounded-full" : "rounded-md",
                moveTarget === true
                  ? "border-dashed border-green-800 bg-surface"
                  : moveTarget === false
                    ? cx(TABLE_STATE_CLASS[status.state], "opacity-35")
                    : TABLE_STATE_CLASS[status.state],
                !table.isActive && "opacity-40",
                selected && "z-10 shadow-[0_0_0_4px_rgba(20,81,62,0.25)]",
                status.overdue && "ring-2 ring-alert ring-offset-2",
              )}
              style={{
                left: pct(table.x - minX, width),
                top: pct(table.y - minY, height),
                width: pct(table.w, width),
                height: pct(table.h, height),
              }}
            >
              <span className="text-sm leading-none font-bold">{table.label}</span>
              <span className="max-w-full truncate text-xs leading-tight font-semibold">{lines.who}</span>
              <span className="max-w-full truncate text-[11px] leading-tight text-muted">{lines.sub}</span>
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
