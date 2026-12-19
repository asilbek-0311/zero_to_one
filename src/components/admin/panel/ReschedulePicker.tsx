"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { hhmm } from "@/lib/admin/format";
import { localDateOf } from "@/lib/admin/time-client";
import type { FloorBooking } from "@/lib/admin/types";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";

interface Props {
  booking: FloorBooking;
  busy: boolean;
  onSave: (date: string, time: string) => void;
  onCancel: () => void;
}

/** Inline date/time picker for changing a booking's time on the same table (SPEC §6.3). */
export function ReschedulePicker({ booking, busy, onSave, onCancel }: Props) {
  const t = useTranslations("Admin.booking");
  const initialDate = localDateOf(booking.startsAt);
  const initialTime = hhmm(booking.startsAt);
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(initialTime);
  const dirty = date !== initialDate || time !== initialTime;
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && dirty) onSave(date, time);
      }}
    >
      <p className="text-[15px] leading-relaxed text-muted">{t("rescheduleHint")}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          {t("date")}
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={cx(INPUT, "tabular")} />
        </label>
        <label className={LABEL}>
          {t("time")}
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className={cx(INPUT, "tabular")} />
        </label>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={busy || !valid || !dirty} className={cx(BUTTON.primary, "flex-1")}>
          {t("saveTime")}
        </button>
        <button type="button" onClick={onCancel} className={cx(BUTTON.secondary, "min-h-13")}>
          {t("cancelMove")}
        </button>
      </div>
    </form>
  );
}
