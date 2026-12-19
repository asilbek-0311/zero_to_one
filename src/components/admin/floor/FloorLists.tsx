"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { isOverdue, lateMinutes } from "@/lib/admin/floor-state";
import { hhmm, isoDate, minutesBetween } from "@/lib/admin/format";
import type { FloorBooking } from "@/lib/admin/types";
import { Chip } from "../ui/Chip";
import { BUTTON, cx, type ChipTone } from "../ui/styles";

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
  const format = useFormatter();
  const [confirmDecline, setConfirmDecline] = useState<string | null>(null);
  if (requests.length === 0) return null;

  return (
    <section
      aria-label={t("requests", { count: requests.length })}
      className="flex max-h-[45%] shrink-0 flex-col gap-2 overflow-y-auto border-b border-gold/25 bg-gold-soft/70 p-3"
    >
      <h2 className="flex items-center gap-2 text-xs font-bold tracking-wide text-warning uppercase">
        <span className="admin-pulse size-2 rounded-full bg-warning" aria-hidden />
        {t("requests", { count: requests.length })}
      </h2>
      {requests.map((r) => {
        const day = isoDate(r.startsAt);
        const label = tableLabel(r.tableId);
        return (
          <article key={r.id} className="admin-fade-in flex flex-col gap-2 rounded-md border border-gold/30 bg-surface p-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-[15px] font-semibold">{r.name ?? t("guest")}</span>
              <span className="shrink-0 text-[15px] font-semibold tabular">
                {day !== today && (
                  <span className="mr-1.5 text-xs font-medium text-muted">
                    {format.dateTime(r.startsAt, { day: "numeric", month: "short" })}
                  </span>
                )}
                {hhmm(r.startsAt)}
              </span>
            </div>
            <p className="text-[13px] text-muted">
              {t("partyMeta", { count: r.partySize })} · {t(`source.${r.source}`)}
              {r.note ? ` · ${r.note}` : ""}
            </p>
            <div className="flex gap-1.5">
              <button type="button" disabled={busy} onClick={() => onAccept(r)} className={cx(BUTTON.primary, "min-h-11 flex-1 text-sm")}>
                {label ? t("acceptAt", { table: label }) : t("accept")}
              </button>
              <button type="button" onClick={() => onChange(r)} className={cx(BUTTON.secondary, "w-[84px]")}>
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
                  className={cx(BUTTON.danger, "border-alert/40 bg-alert-soft px-2 text-xs")}
                >
                  {t("declineConfirm")}
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={t("decline")}
                  onClick={() => setConfirmDecline(r.id)}
                  className={cx(BUTTON.danger, "w-11 px-0 text-lg")}
                >
                  ×
                </button>
              )}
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
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="p-3 pb-2">
        <div role="tablist" className="flex rounded-md bg-cream p-0.5">
          {(["in", "out"] as const).map((key) => (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(
                "h-11 flex-1 rounded-sm text-sm font-semibold transition-[background-color,color,box-shadow]",
                tab === key ? "bg-surface text-ink shadow-[0_1px_3px_rgba(20,33,28,0.12)]" : "text-muted hover:text-ink",
              )}
            >
              {key === "in" ? t("comingIn", { count: coming.length }) : t("goingOut", { count: going.length })}
            </button>
          ))}
        </div>
      </div>
      <ul role="tabpanel" className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 pb-3">
        {rows.length === 0 && <li className="px-2 py-8 text-center text-sm text-muted">{t("nobody")}</li>}
        {rows.map((b) => (
          <li key={b.id}>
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
        "flex min-h-16 w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left transition-colors",
        selected ? "border-green-800 bg-sage" : "border-hairline bg-surface hover:border-hairline-strong hover:bg-ivory",
      )}
    >
      <span className="flex w-14 shrink-0 flex-col">
        <span className="text-[17px] font-semibold tabular">{hhmm(time)}</span>
        <span className={cx("text-[11px]", late > 0 ? "font-semibold text-alert" : "text-muted")}>{timeSub}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[15px] font-semibold">{b.name ?? t("walkInGuest")}</span>
        <span className="truncate text-[13px] text-muted">{meta.join(" · ")}</span>
      </span>
      <Chip tone={chip.tone}>{chip.label}</Chip>
    </button>
  );
}
