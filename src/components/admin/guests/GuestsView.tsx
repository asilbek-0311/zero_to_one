"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Object3D } from "@/components/art/Object3D";
import { formatDate } from "@/lib/admin/dates";
import { formatPhone, formatUzs } from "@/lib/admin/format";
import type { GuestRow } from "@/lib/admin/queries";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT_ON_PAGE, cx } from "../ui/styles";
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
  const locale = useLocale();
  const pathname = usePathname();
  const [selected, setSelected] = useState<string | null>(null);
  const guest = guests.find((g) => g.id === selected) ?? null;
  const cols = canSeeSpend ? "grid-cols-[1.5fr_1.2fr_70px_120px_110px_1.4fr]" : "grid-cols-[1.5fr_1.2fr_70px_110px_1.6fr]";

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden px-3 pb-3 md:px-4 md:pb-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="type-h2 px-1">{t("title")}</h1>
        <form action={pathname} role="search" className="flex w-full gap-2 sm:w-auto">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder={t("search")}
            aria-label={t("search")}
            className={cx(INPUT_ON_PAGE, "min-w-0 text-sm sm:w-72")}
          />
          <button type="submit" className={cx(BUTTON.white, "min-h-12")}>
            {t("find")}
          </button>
        </form>
      </div>

      <div className="relative min-h-0 flex-1 overflow-auto rounded-lg bg-surface">
        <ul className="px-2 py-1 md:hidden">
          {guests.map((g) => (
            <li key={g.id} className="border-b border-line py-1 last:border-0">
              <button type="button" onClick={() => setSelected(g.id)} className="flex w-full items-center gap-3 rounded-md px-3 py-3 text-left hover:bg-tile">
                <Avatar name={g.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] leading-tight font-bold">{g.name}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-muted tabular">{formatPhone(g.phone) || "–"}</span>
                </span>
                <span className="shrink-0 text-right text-[13px] text-muted">
                  <b className="block text-lg leading-tight font-extrabold text-ink tabular">{g.visits}</b>
                  {t("col.visits")}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="hidden min-w-[760px] md:block">
          <div className={cx("sticky top-0 z-10 grid gap-3 border-b border-line bg-surface px-6 py-3.5 text-[13px] text-muted", cols)}>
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
                    "grid min-h-16 w-full items-center gap-3 border-b border-line px-6 py-2 text-left text-[15px] transition-colors",
                    cols,
                    selected === g.id ? "bg-orchid-soft" : "hover:bg-tile",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3 font-bold">
                    <Avatar name={g.name} />
                    <span className="truncate">{g.name}</span>
                    {g.visits >= 3 && <Chip tone="success">{t("regular")}</Chip>}
                  </span>
                  <span className="text-ink-2 tabular">{formatPhone(g.phone) || "–"}</span>
                  <span className="font-extrabold tabular">{g.visits}</span>
                  {canSeeSpend && <span className="font-semibold tabular">{formatUzs(g.spendUzs ?? 0)}</span>}
                  <span className="text-muted">
                    {g.lastVisitAt ? formatDate(g.lastVisitAt, "withYear", locale) : "–"}
                  </span>
                  <span className="truncate text-muted">
                    {g.allergies && <span className="mr-1 font-semibold text-alert">{t("allergyShort")}</span>}
                    {g.notes ?? ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        {guests.length === 0 && (
          <div className="flex flex-col items-center gap-5 p-10 text-center text-base text-muted">
            <Object3D name="armchair" sizes="150px" className="w-32" />
            {q ? t("noMatch") : t("empty")}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-4 px-1 text-sm text-muted empty:hidden">
        {!canSeeSpend && <span>{t("spendHidden")}</span>}
        {limited && <span>{t("limited")}</span>}
      </div>

      {guest && <GuestPanel key={guest.id} branchId={branchId} guest={guest} onClose={() => setSelected(null)} />}
    </div>
  );
}

/** Plum circle with an orchid letter, as on the account button. */
function Avatar({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-plum text-[15px] font-extrabold text-orchid">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
