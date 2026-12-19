"use client";

import { BellRing } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Object3D } from "@/components/art/Object3D";
import { formatDate } from "@/lib/admin/dates";
import { isOverdue, lateMinutes } from "@/lib/admin/floor-state";
import { hhmm, isoDate, minutesBetween } from "@/lib/admin/format";
import type { FloorBooking } from "@/lib/admin/types";
import { Chip } from "../ui/Chip";
import { BUTTON, SEGMENT, cx, type ChipTone } from "../ui/styles";

interface RequestsProps {
  requests: FloorBooking[];
  tableLabel: (id: string | null) => string | null;
  today: string;
  busy: boolean;
  onAccept: (b: FloorBooking) => void;
  onChange: (b: FloorBooking) => void;
  onDecline: (b: FloorBooking) => void;
}

/** New online requests on top of the left column, each one tap from an answer (SPEC 6.3). */
export function RequestsList({ requests, tableLabel, today, busy, onAccept, onChange, onDecline }: RequestsProps) {
  const t = useTranslations("Admin.floor");
  const locale = useLocale();
  const [confirmDecline, setConfirmDecline] = useState<string | null>(null);
  if (requests.length === 0) return null;

  return (
    <section
      aria-label={t("requests", { count: requests.length })}
      className="flex max-h-[55%] shrink-0 flex-col gap-2.5 overflow-y-auto rounded-lg bg-orchid p-2.5"
    >
      <h2 className="flex items-center gap-2.5 px-2.5 pt-1.5 text-[17px] font-extrabold tracking-[-0.015em]">
        <BellRing aria-hidden size={20} strokeWidth={2.4} />
        {t("requests", { count: requests.length })}
      </h2>
      {requests.map((r) => {
        const day = isoDate(r.startsAt);
        const label = tableLabel(r.tableId);
        return (
          <article key={r.id} className="admin-fade-in flex flex-col gap-3 rounded-[20px] bg-surface p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-base leading-tight font-bold">{r.name ?? t("guest")}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {t("partyMeta", { count: r.partySize })}, {t(`source.${r.source}`)}
                </p>
              </div>
              <p className="shrink-0 text-right">
                <span className="block text-xl leading-tight font-extrabold tracking-[-0.02em] tabular">{hhmm(r.startsAt)}</span>
                {day !== today && <span className="block text-xs font-medium text-muted">{formatDate(r.startsAt, "dayMonthShort", locale)}</span>}
              </p>
            </div>
            {r.note && <p className="rounded-sm bg-tile px-3 py-2 text-sm leading-snug text-ink-2">{r.note}</p>}
            <div className="flex flex-col gap-2">
              <button type="button" disabled={busy} onClick={() => onAccept(r)} className={cx(BUTTON.primary, "w-full")}>
                {label ? t("acceptAt", { table: label }) : t("accept")}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => onChange(r)} className={BUTTON.secondary}>
                  {t("change")}
                </button>
                {confirmDecline === r.id ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setConfirmDecline(null);
                      onDecline(r);
                    }}
                    className={BUTTON.armed}
                  >
                    {t("declineConfirm")}
                  </button>
                ) : (
                  <button type="button" onClick={() => setConfirmDecline(r.id)} className={BUTTON.danger}>
                    {t("decline")}
                  </button>
                )}
              </div>
            </div>
          </article>
        );
      })}
    </section>
  );
}

interface ComingGoingProps {
  coming: FloorBooking[];
  going: FloorBooking[];
  now: number;
  live: boolean;
  selectedId: string | null;
  tableLabel: (id: string | null) => string | null;
  onPick: (b: FloorBooking) => void;
}

/** "Coming in" (by time, late marked) and "Going out" (by expected end) tabs. */
export function ComingGoing({ coming, going, now, live, selectedId, tableLabel, onPick }: ComingGoingProps) {
  const t = useTranslations("Admin.floor");
  const [tab, setTab] = useState<"in" | "out">("in");
  const rows = tab === "in" ? coming : going;

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-lg bg-surface">
      <div className="p-3 pb-2">
        <div role="tablist" className={SEGMENT.track}>
          {(["in", "out"] as const).map((key) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(SEGMENT.item, "min-h-11 flex-1 px-3", tab === key ? SEGMENT.on : SEGMENT.off)}
            >
              {key === "in" ? t("comingIn", { count: coming.length }) : t("goingOut", { count: going.length })}
            </button>
          ))}
        </div>
      </div>
      <ul role="tabpanel" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-3">
        {rows.length === 0 && (
          <li className="flex flex-1 flex-col items-center justify-center gap-4 px-2 py-8 text-center text-[15px] text-muted">
            <Object3D name="armchair" small sizes="110px" className="w-24" />
            {t("nobody")}
          </li>
        )}
        {rows.map((b) => (
          <li key={b.id} className="border-b border-line py-1 last:border-0">
            <BookingRow
              booking={b}
              mode={tab}
              now={now}
              live={live}
              selected={selectedId === b.id}
              table={tableLabel(b.tableId)}
              onPick={() => onPick(b)}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

interface RowProps {
  booking: FloorBooking;
  mode: "in" | "out";
  now: number;
  live: boolean;
  selected: boolean;
  table: string | null;
  onPick: () => void;
}

function BookingRow({ booking: b, mode, now, live, selected, table, onPick }: RowProps) {
  const t = useTranslations("Admin.floor");
  const late = live ? lateMinutes(b, now) : 0;
  let time: number;
  let timeSub: string;
  let chip: { tone: ChipTone; label: string };

  if (mode === "out") {
    time = b.endsAt;
    const left = minutesBetween(now, b.endsAt);
    timeSub = left > 0 ? t("inMinutes", { minutes: left }) : t("overdue");
    chip =
      b.status === "clearing"
        ? { tone: "clearing", label: t("state.clearing") }
        : live && isOverdue(b, now)
          ? { tone: "alert", label: t("overdue") }
          : left <= 15
            ? { tone: "warning", label: t("leaving") }
            : { tone: "success", label: t("state.seated") };
  } else {
    time = b.startsAt;
    const diff = minutesBetween(now, b.startsAt);
    timeSub = diff >= 0 ? t("inMinutes", { minutes: diff }) : t("minutesAgo", { minutes: -diff });
    chip =
      late > 0
        ? { tone: "alert", label: t("state.late") }
        : b.status === "requested"
          ? { tone: "warning", label: t("notConfirmed") }
          : { tone: "neutral", label: t("confirmed") };
  }

  const meta = [
    t("partyMeta", { count: b.partySize }),
    table ? t("table", { label: table }) : null,
    b.allergies ? t("allergy") : b.tags[0] ?? null,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={selected}
      className={cx(
        "flex w-full items-center gap-3 rounded-md px-3 py-3 text-left transition-colors",
        selected ? "bg-orchid-soft" : "hover:bg-tile",
      )}
    >
      <span className="w-15 shrink-0">
        <span className="block text-lg leading-tight font-extrabold tracking-[-0.02em] tabular">{hhmm(time)}</span>
        <span className={cx("block text-xs leading-tight", late > 0 ? "font-semibold text-alert" : "text-muted")}>{timeSub}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <span className="max-w-full truncate text-[15px] leading-tight font-bold">{b.name ?? t("walkInGuest")}</span>
        <span className="max-w-full truncate text-[13px] leading-tight text-muted">{meta.join(", ")}</span>
        <Chip tone={chip.tone} className="mt-0.5 h-6 px-2.5 text-xs">
          {chip.label}
        </Chip>
      </span>
    </button>
  );
}
