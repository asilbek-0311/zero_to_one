"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { freeTablesFor } from "@/lib/admin/floor-state";
import { localTimeMs } from "@/lib/admin/time-client";
import type { FloorBooking, FloorRules, FloorTable } from "@/lib/admin/types";
import { partyDuration } from "@/lib/admin/walk-in";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { PartyPicker } from "./PartyPicker";
import { SlidePanel } from "./SlidePanel";

export interface PhoneBookingRequest {
  guestName: string;
  phone?: string;
  partySize: number;
  date: string;
  time: string;
  tableId?: string;
  note?: string;
  override: boolean;
}

interface Props {
  /** Day loaded on the floor: table suggestions are exact only for it. */
  loadedDate: string;
  tables: FloorTable[];
  bookings: FloorBooking[];
  rules: FloorRules;
  busy: boolean;
  onSave: (req: PhoneBookingRequest) => void;
  onClose: () => void;
}

const TIMES = Array.from({ length: (24 - 8) * 4 }, (_, i) => {
  const minutes = 8 * 60 + i * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** Phone or in-person booking for any day (SPEC-MVP 2.8). Confirmed straight away. */
export function NewBookingPanel({ loadedDate, tables, bookings, rules, busy, onSave, onClose }: Props) {
  const t = useTranslations("Admin.newBooking");
  const tf = useTranslations("Admin.floor");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [party, setParty] = useState<number | null>(2);
  const [date, setDate] = useState(loadedDate);
  const [time, setTime] = useState("19:00");
  const [tableId, setTableId] = useState<string>("");
  const [note, setNote] = useState("");

  const sameDay = date === loadedDate;
  const start = localTimeMs(date, time);
  const blockedUntil = start + ((party ? partyDuration(rules.durationByParty, party) : 120) + rules.bufferMinutes) * 60_000;
  const candidates = party && sameDay ? freeTablesFor({ tables, bookings, party, start, blockedUntil }) : [];
  const chosen = candidates.find((c) => c.table.id === tableId);
  const ready = name.trim().length > 0 && !!party;

  return (
    <SlidePanel
      kicker={t("kicker")}
      title={t("title")}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() =>
            party &&
            onSave({
              guestName: name.trim(),
              phone: phone.trim() || undefined,
              partySize: party,
              date,
              time,
              tableId: tableId || undefined,
              note: note.trim() || undefined,
              override: chosen ? !chosen.fits : false,
            })
          }
          className={cx(BUTTON.primary, "w-full")}
        >
          {ready ? t("save", { time }) : t("typeName")}
        </button>
      }
    >
      <label className={LABEL}>
        {t("name")}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" className={INPUT} />
      </label>
      <label className={LABEL}>
        {t("phone")}
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="+998 __ ___ __ __"
          maxLength={40}
          className={INPUT}
        />
      </label>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("guests")}</span>
        <PartyPicker value={party} onChange={setParty} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          {t("date")}
          <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className={INPUT} />
        </label>
        <label className={LABEL}>
          {t("time")}
          <select value={time} onChange={(e) => setTime(e.target.value)} className={INPUT}>
            {TIMES.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("table")}</span>
        <div className="flex flex-wrap gap-2">
          <TableChip active={tableId === ""} onClick={() => setTableId("")} label={t("auto")} sub={t("autoHint")} />
          {candidates.map(({ table, fits }) => (
            <TableChip
              key={table.id}
              active={tableId === table.id}
              warn={!fits}
              onClick={() => setTableId(table.id)}
              label={table.label}
              sub={tf("seatsShort", { max: table.seatsMax })}
            />
          ))}
        </div>
        {!sameDay && <p className="text-xs text-muted">{t("otherDayHint")}</p>}
        {sameDay && party && candidates.length === 0 && (
          <p className="rounded-md bg-alert-soft px-3 py-2.5 text-sm font-semibold text-alert">{t("noTable")}</p>
        )}
      </div>
      <label className={LABEL}>
        {t("note")}
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} className={cx(INPUT, "py-2 text-sm")} />
      </label>
    </SlidePanel>
  );
}

function TableChip(props: { active: boolean; warn?: boolean; label: string; sub: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={props.active}
      onClick={props.onClick}
      className={cx(
        "flex min-h-12 min-w-16 flex-col items-center justify-center rounded-md border px-3 transition-colors",
        props.active ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface hover:bg-ivory",
        props.warn && !props.active && "border-warning",
      )}
    >
      <span className="text-sm font-bold">{props.label}</span>
      <span className="text-[11px] opacity-75">{props.sub}</span>
    </button>
  );
}
