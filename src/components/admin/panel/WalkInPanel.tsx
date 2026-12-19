"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { freeTablesFor, nextStartOnTable } from "@/lib/admin/floor-state";
import { hhmm } from "@/lib/admin/format";
import type { FloorBooking, FloorRules, FloorTable } from "@/lib/admin/types";
import { walkInDuration, walkInFits } from "@/lib/admin/walk-in";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { PartyPicker } from "./PartyPicker";
import { SlidePanel } from "./SlidePanel";

export interface WalkInRequest {
  tableId: string;
  partySize: number;
  guestName?: string;
  override: boolean;
}

interface Props {
  tables: FloorTable[];
  bookings: FloorBooking[];
  rules: FloorRules;
  now: number;
  /** Set when the host tapped a free table on the floor. */
  table: FloorTable | null;
  busy: boolean;
  onSeat: (req: WalkInRequest) => void;
  onClose: () => void;
}

/** Seat a walk-in: from a tapped free table, or "+ Walk-in" (party first, then a table). */
export function WalkInPanel({ tables, bookings, rules, now, table, busy, onSeat, onClose }: Props) {
  const t = useTranslations("Admin.walkIn");
  const tf = useTranslations("Admin.floor");
  const [party, setParty] = useState<number | null>(null);
  const [picked, setPicked] = useState<string | null>(table?.id ?? null);
  const [name, setName] = useState("");
  const [override, setOverride] = useState(false);

  const minEnd = now + (rules.walkInMinMinutes + rules.bufferMinutes) * 60_000;
  const candidates = party ? freeTablesFor({ tables, bookings, party, start: now, blockedUntil: minEnd }) : [];
  const target = tables.find((x) => x.id === (table?.id ?? picked)) ?? null;
  const next = target ? nextStartOnTable(target.id, bookings, now) : null;
  const fits = !!target && !!party && target.seatsMin <= party && party <= target.seatsMax;
  const timeOk = !target || walkInFits(rules, now, next);
  const length = party && target ? walkInDuration({ rules, party, now, nextStart: next }) : null;
  const canSeat = !!party && !!target && timeOk && (fits || override);

  return (
    <SlidePanel
      kicker={table ? t("kickerTable") : t("kicker")}
      title={table ? tf("table", { label: table.label }) : t("title")}
      sub={table ? tf("seats", { min: table.seatsMin, max: table.seatsMax }) : undefined}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={!canSeat || busy}
          onClick={() => target && party && onSeat({ tableId: target.id, partySize: party, guestName: name.trim() || undefined, override: !fits })}
          className={cx(BUTTON.primary, "w-full")}
        >
          {canSeat && target ? t("seatAt", { table: target.label }) : party ? t("pickTable") : t("pickParty")}
        </button>
      }
    >
      {table && (
        <p className={cx("rounded-md px-3 py-2.5 text-[15px] font-semibold", timeOk ? "bg-success-soft text-success" : "bg-alert-soft text-alert")}>
          {next ? (timeOk ? t("freeUntil", { time: hhmm(next) }) : t("bookedSoon", { time: hhmm(next) })) : t("freeAllEvening")}
        </p>
      )}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">{t("howMany")}</span>
        <PartyPicker value={party} onChange={setParty} />
      </div>

      {!table && party && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">{t("freeNow")}</span>
          {candidates.filter((c) => c.fits || override).length === 0 ? (
            <p className="rounded-md bg-alert-soft px-3 py-2.5 text-sm font-semibold text-alert">{t("noTable", { count: party })}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {candidates
                .filter((c) => c.fits || override)
                .map(({ table: c, fits: ok }) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={picked === c.id}
                    onClick={() => setPicked(c.id)}
                    className={cx(
                      "flex min-h-12 min-w-16 flex-col items-center justify-center rounded-md border px-3 transition-colors",
                      picked === c.id ? "border-green-800 bg-green-800 text-white" : "border-hairline bg-surface hover:bg-ivory",
                      !ok && picked !== c.id && "border-warning",
                    )}
                  >
                    <span className="text-sm font-bold">{c.label}</span>
                    <span className="text-[11px] opacity-75">{tf("seatsShort", { max: c.seatsMax })}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      )}

      {party && target && !fits && (
        <p className="rounded-md bg-warning-soft px-3 py-2.5 text-sm text-warning">
          {t("doesNotFit", { min: target.seatsMin, max: target.seatsMax })}
        </p>
      )}
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} className="size-5 accent-green-800" />
        {t("ignoreSeats")}
      </label>
      <label className={LABEL}>
        {t("name")}
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder={t("namePlaceholder")} className={INPUT} />
      </label>
      {length !== null && timeOk && <p className="text-sm text-muted">{t("length", { minutes: length, time: hhmm(now + length * 60_000) })}</p>}
    </SlidePanel>
  );
}
