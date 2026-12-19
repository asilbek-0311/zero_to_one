"use client";

import { Phone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { formatDate } from "@/lib/admin/dates";
import { isOverdue, lateMinutes, suggestsNoShow, type TableCandidate } from "@/lib/admin/floor-state";
import { formatPhone, formatUzs, hhmm } from "@/lib/admin/format";
import type { FloorBooking } from "@/lib/admin/types";
import { Chip } from "../ui/Chip";
import { BUTTON, NOTE, STATUS_TONE, cx } from "../ui/styles";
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
  const locale = useLocale();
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

  const occasionKey = `occasion.${b.occasion}` as Parameters<typeof t.has>[0];
  const occasion = b.occasion && (t.has(occasionKey) ? t(occasionKey as "occasion.birthday") : b.occasion);
  const alerts = [b.allergies && t("allergyLine", { text: b.allergies }), b.guestNotes, occasion && t("occasionLine", { text: occasion })].filter(
    Boolean,
  ) as string[];

  return (
    <SlidePanel
      kicker={t("kicker", { time: hhmm(b.startsAt), table })}
      title={b.name ?? tf("walkInGuest")}
      sub={b.phone ? <a href={`tel:${b.phone}`} className="inline-flex items-center gap-2 font-semibold text-violet underline-offset-4 hover:underline"><Phone aria-hidden size={16} strokeWidth={2.4} />{formatPhone(b.phone)}</a> : undefined}
      onClose={props.onClose}
      scrim={!moving}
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
                    className={cx(armed === a.key ? BUTTON.armed : a.danger ? BUTTON.danger : BUTTON.secondary, "min-h-12", a.emphasis && "col-span-2")}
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
            <p className={NOTE.alert}>
              {t("noShowHint", { minutes: late })}
            </p>
          )}
          {alerts.length > 0 && (
            <div className="flex flex-col gap-1 rounded-md bg-orchid-soft px-4 py-3 text-[15px] leading-relaxed font-medium">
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
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 px-1 text-[15px]">
            <dt className="text-muted">{t("date")}</dt>
            <dd className="text-right font-semibold">{formatDate(b.startsAt, "full", locale)}</dd>
            <dt className="text-muted">{t("until")}</dt>
            <dd className="text-right font-semibold tabular">{hhmm(b.endsAt)}</dd>
            <dt className="text-muted">{t("source")}</dt>
            <dd className="text-right font-semibold">{tf(`source.${b.source}`)}</dd>
            {b.spendUzs !== null && (
              <>
                <dt className="text-muted">{t("spend")}</dt>
                <dd className="text-right font-semibold tabular">{t("spendValue", { amount: formatUzs(b.spendUzs) })}</dd>
              </>
            )}
          </dl>

          {b.status === "pending" && <p className={NOTE.info}>{t("pendingHint")}</p>}

          <NoteEditor initial={b.note ?? ""} busy={busy} onSave={props.onSaveNote} />
        </>
      )}
    </SlidePanel>
  );
}
