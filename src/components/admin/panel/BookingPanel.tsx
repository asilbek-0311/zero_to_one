"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { isOverdue, lateMinutes, suggestsNoShow, type TableCandidate } from "@/lib/admin/floor-state";
import { formatPhone, formatUzs, hhmm } from "@/lib/admin/format";
import type { FloorBooking } from "@/lib/admin/types";
import { Chip } from "../ui/Chip";
import { BUTTON, STATUS_TONE, cx } from "../ui/styles";
import { MovePicker } from "./MovePicker";
import { NoteEditor } from "./NoteEditor";
import { ReschedulePicker } from "./ReschedulePicker";
import { Fact, SlidePanel } from "./SlidePanel";

export type StaffTarget = "confirmed" | "declined" | "seated" | "clearing" | "completed" | "cancelled" | "no_show";

interface Props {
  booking: FloorBooking;
  tableLabel: string | null;
  now: number;
  live: boolean;
  /** The booking's day is the one loaded, so move candidates are known. */
  canMoveHere: boolean;
  moving: boolean;
  candidates: TableCandidate[];
  busy: boolean;
  onClose: () => void;
  onStatus: (to: StaffTarget) => void;
  onStartMove: () => void;
  onCancelMove: () => void;
  onMoveTo: (tableId: string, override: boolean) => void;
  onReschedule: (date: string, time: string, onDone: () => void) => void;
  onSendReminder: () => void;
  onSaveNote: (note: string) => void;
}

interface Action {
  key: string;
  label: string;
  run: () => void;
  danger?: boolean;
  /** Needs a second tap. */
  confirm?: boolean;
  emphasis?: boolean;
}

/** A booking: guest, tags, allergies and notes, then one main action and secondary ones (SPEC 6.3). */
export function BookingPanel(props: Props) {
  const { booking: b, tableLabel, now, live, canMoveHere, moving, candidates, busy } = props;
  const t = useTranslations("Admin.booking");
  const tf = useTranslations("Admin.floor");
  const format = useFormatter();
  const [armed, setArmed] = useState<string | null>(null);
  const [rescheduling, setRescheduling] = useState(false);

  const late = live ? lateMinutes(b, now) : 0;
  const noShowHint = live && suggestsNoShow(b, now);
  const table = tableLabel ? tf("table", { label: tableLabel }) : t("noTable");
  const move: Action = { key: "move", label: t("moveTable"), run: props.onStartMove };
  const changeTime: Action = { key: "time", label: t("changeTime"), run: () => setRescheduling(true) };

  let primary: Action | null = null;
  let secondary: Action[] = [];
  switch (b.status) {
    case "requested":
      primary = { key: "confirm", label: t("confirmAt", { table }), run: () => props.onStatus("confirmed") };
      secondary = [
        { key: "seat", label: t("seatNow"), run: () => props.onStatus("seated") },
        move,
        changeTime,
        { key: "decline", label: t("decline"), run: () => props.onStatus("declined"), danger: true, confirm: true },
      ];
      break;
    case "confirmed":
      primary = { key: "seat", label: t("seatAt", { table }), run: () => props.onStatus("seated") };
      secondary = [
        move,
        changeTime,
        ...(b.hasTelegram ? [{ key: "remind", label: t("sendReminder"), run: props.onSendReminder }] : []),
        { key: "cancel", label: t("cancel"), run: () => props.onStatus("cancelled"), danger: true, confirm: true },
        {
          key: "noshow",
          label: t("noShow"),
          run: () => props.onStatus("no_show"),
          danger: true,
          confirm: true,
          emphasis: noShowHint,
        },
      ];
      break;
    case "seated":
      primary = { key: "clear", label: t("guestsLeft"), run: () => props.onStatus("clearing") };
      secondary = [move, { key: "complete", label: t("complete"), run: () => props.onStatus("completed") }];
      break;
    case "clearing":
      primary = { key: "ready", label: t("tableReady"), run: () => props.onStatus("completed") };
      break;
  }
  if (!canMoveHere) secondary = secondary.filter((a) => a.key !== "move");

  const tap = (a: Action) => {
    if (a.confirm && armed !== a.key) {
      setArmed(a.key);
      return;
    }
    setArmed(null);
    a.run();
  };

  const alerts = [b.allergies && t("allergyLine", { text: b.allergies }), b.guestNotes, b.occasion && t("occasionLine", { text: b.occasion })].filter(
    Boolean,
  ) as string[];

  return (
    <SlidePanel
      kicker={t("kicker", { time: hhmm(b.startsAt), table })}
      title={b.name ?? tf("walkInGuest")}
      sub={b.phone ? <a href={`tel:${b.phone}`} className="font-medium text-green-800 underline-offset-2 hover:underline">{formatPhone(b.phone)}</a> : undefined}
      onClose={props.onClose}
      footer={
        moving || rescheduling ? null : (
          <>
            {primary && (
              <button type="button" disabled={busy} onClick={() => tap(primary)} className={cx(BUTTON.primary, "w-full")}>
                {primary.label}
              </button>
            )}
            {secondary.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {secondary.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    disabled={busy}
                    onClick={() => tap(a)}
                    className={cx(
                      a.danger ? BUTTON.danger : BUTTON.secondary,
                      "min-h-12",
                      armed === a.key && "border-alert bg-alert text-white hover:bg-alert",
                      a.emphasis && armed !== a.key && "border-alert/50 bg-alert-soft",
                    )}
                  >
                    {armed === a.key ? t("tapToConfirm") : a.label}
                  </button>
                ))}
              </div>
            )}
          </>
        )
      }
    >
      {moving ? (
        <MovePicker booking={b} candidates={candidates} busy={busy} onPick={props.onMoveTo} onCancel={props.onCancelMove} />
      ) : rescheduling ? (
        <ReschedulePicker
          booking={b}
          busy={busy}
          onSave={(date, time) => props.onReschedule(date, time, () => setRescheduling(false))}
          onCancel={() => setRescheduling(false)}
        />
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Chip tone={late > 0 ? "alert" : STATUS_TONE[b.status]}>
              {late > 0 ? tf("lateBy", { minutes: late }) : tf(`status.${b.status}`)}
            </Chip>
            {live && isOverdue(b, now) && <Chip tone="alert">{tf("overdue")}</Chip>}
            {b.tags.map((tag) => (
              <Chip key={tag} tone="neutral">
                {tag}
              </Chip>
            ))}
            {b.status === "requested" && !b.guestConfirmed && <Chip tone="warning">{tf("notConfirmed")}</Chip>}
          </div>

          {noShowHint && (
            <p className="rounded-md border border-alert/30 bg-alert-soft px-3 py-2.5 text-sm font-medium text-alert">
              {t("noShowHint", { minutes: late })}
            </p>
          )}
          {alerts.length > 0 && (
            <div className="flex flex-col gap-1 rounded-md border border-gold/30 bg-warning-soft px-3 py-2.5 text-sm leading-relaxed">
              {alerts.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2">
            <Fact label={t("guests")} value={b.partySize} />
            <Fact label={t("time")} value={`${hhmm(b.startsAt)}`} />
            <Fact label={t("visits")} value={b.visits} />
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-muted">{t("date")}</dt>
            <dd className="font-medium">{format.dateTime(b.startsAt, { weekday: "short", day: "numeric", month: "long" })}</dd>
            <dt className="text-muted">{t("until")}</dt>
            <dd className="font-medium tabular">{hhmm(b.endsAt)}</dd>
            <dt className="text-muted">{t("source")}</dt>
            <dd className="font-medium">{tf(`source.${b.source}`)}</dd>
            {b.spendUzs !== null && (
              <>
                <dt className="text-muted">{t("spend")}</dt>
                <dd className="font-medium tabular">{formatUzs(b.spendUzs)} UZS</dd>
              </>
            )}
          </dl>

          {b.status === "pending" && <p className="rounded-md bg-cream px-3 py-2.5 text-sm text-muted">{t("pendingHint")}</p>}

          <NoteEditor initial={b.note ?? ""} busy={busy} onSave={props.onSaveNote} />
        </>
      )}
    </SlidePanel>
  );
}
