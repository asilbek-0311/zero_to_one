"use client";

import { useFormatter, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { formatPhone, formatUzs } from "@/lib/admin/format";
import type { GuestRow } from "@/lib/admin/queries";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT, cx } from "../ui/styles";
import { GuestPanel } from "./GuestPanel";

interface Props {
  branchId: string;
  q: string;
  guests: GuestRow[];
  canSeeSpend: boolean;
  limited: boolean;
}

export function GuestsView({ branchId, q, guests, canSeeSpend, limited }: Props) {
  const t = useTranslations("Admin.guests");
  const format = useFormatter();
  const pathname = usePathname();
  const [selected, setSelected] = useState<string | null>(null);
  const guest = guests.find((g) => g.id === selected) ?? null;
  const cols = canSeeSpend ? "grid-cols-[1.5fr_1.2fr_70px_120px_110px_1.4fr]" : "grid-cols-[1.5fr_1.2fr_70px_110px_1.6fr]";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-hidden p-4 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <form action={pathname} role="search" className="flex gap-2">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t("search")}
            aria-label={t("search")}
            className={cx(INPUT, "w-64 text-sm")}
          />
          <button type="submit" className={BUTTON.secondary}>
            {t("find")}
          </button>
        </form>
      </div>

      <div className="min-h-0 flex-1 overflow-auto rounded-lg border border-hairline bg-surface">
        <div className="min-w-[760px]">
          <div className={cx("sticky top-0 z-10 grid gap-3 border-b border-hairline bg-surface px-4 py-3 text-xs font-semibold text-muted", cols)}>
            <span>{t("col.guest")}</span>
            <span>{t("col.phone")}</span>
            <span>{t("col.visits")}</span>
            {canSeeSpend && <span>{t("col.spend")}</span>}
            <span>{t("col.lastVisit")}</span>
            <span>{t("col.notes")}</span>
          </div>
          <ul>
            {guests.map((g) => (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => setSelected(g.id)}
                  aria-pressed={selected === g.id}
                  className={cx(
                    "grid min-h-13 w-full items-center gap-3 border-b border-hairline/60 px-4 py-2 text-left text-sm transition-colors hover:bg-ivory",
                    cols,
                    selected === g.id && "bg-sage",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 font-semibold">
                    <span className="truncate">{g.name}</span>
                    {g.visits >= 3 && <Chip tone="success">{t("regular")}</Chip>}
                  </span>
                  <span className="text-muted tabular">{formatPhone(g.phone) || "–"}</span>
                  <span className="tabular">{g.visits}</span>
                  {canSeeSpend && <span className="font-semibold tabular">{formatUzs(g.spendUzs ?? 0)}</span>}
                  <span className="text-muted">
                    {g.lastVisitAt ? format.dateTime(g.lastVisitAt, { day: "numeric", month: "short", year: "2-digit" }) : "–"}
                  </span>
                  <span className="truncate text-muted">
                    {g.allergies && <span className="mr-1 font-semibold text-alert">{t("allergyShort")}</span>}
                    {g.notes ?? ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {guests.length === 0 && <p className="p-10 text-center text-sm text-muted">{q ? t("noMatch") : t("empty")}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-4 text-xs text-muted">
        {!canSeeSpend && <span>{t("spendHidden")}</span>}
        {limited && <span>{t("limited")}</span>}
      </div>

      {guest && <GuestPanel key={guest.id} branchId={branchId} guest={guest} onClose={() => setSelected(null)} />}
    </div>
  );
}
