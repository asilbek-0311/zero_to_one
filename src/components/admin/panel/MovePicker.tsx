"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import type { TableCandidate } from "@/lib/admin/floor-state";
import type { FloorBooking } from "@/lib/admin/types";
import { BUTTON, cx } from "../ui/styles";

interface Props {
  booking: FloorBooking;
  candidates: TableCandidate[];
  busy: boolean;
  onPick: (tableId: string, override: boolean) => void;
  onCancel: () => void;
}

/**
 * "Move table" mode: tables free for the whole visit. Tables that don't fit
 * the party appear only with the override switched on (SPEC 6.5); a table
 * that overlaps another booking is never offered (F7).
 */
export function MovePicker({ booking, candidates, busy, onPick, onCancel }: Props) {
  const t = useTranslations("Admin.booking");
  const tf = useTranslations("Admin.floor");
  const [override, setOverride] = useState(false);
  const shown = candidates.filter((c) => c.fits || override);

  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-md bg-orchid-soft px-3 py-2.5 text-sm font-semibold text-violet">
        {t("moveHint", { count: booking.partySize })}
      </p>
      {shown.length === 0 ? (
        <p className="rounded-md bg-alert-soft px-3 py-2.5 text-sm font-semibold text-alert">{t("noFreeTables")}</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {shown.map(({ table, fits }) => (
            <li key={table.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => onPick(table.id, !fits)}
                className={cx(
                  "flex h-16 w-full flex-col items-center justify-center rounded-md border-2 border-dashed bg-surface transition-[background-color,transform] hover:bg-orchid-soft active:scale-[0.97]",
                  fits ? "border-plum" : "border-warning",
                )}
              >
                <span className="text-base font-bold">{table.label}</span>
                <span className={cx("text-xs", fits ? "text-muted" : "font-semibold text-warning")}>
                  {tf("seats", { min: table.seatsMin, max: table.seatsMax })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={override}
          onChange={(e) => setOverride(e.target.checked)}
          className="size-5 accent-plum"
        />
        {t("ignoreSeats")}
      </label>
      <button type="button" onClick={onCancel} className={BUTTON.secondary}>
        {t("cancelMove")}
      </button>
    </div>
  );
}
