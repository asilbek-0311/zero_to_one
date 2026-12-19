"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { saveTable } from "@/lib/admin/actions/settings";
import type { FloorTable, FloorZone } from "@/lib/admin/types";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";

interface Props {
  branchId: string;
  zones: FloorZone[];
  table: FloorTable | null;
  onDone: () => void;
}

type Draft = Omit<FloorTable, "id">;

const EMPTY: Draft = { label: "", zoneId: null, seatsMin: 1, seatsMax: 4, shape: "rect", x: 100, y: 100, w: 80, h: 80, isActive: true };

/** Table form (SPEC-MVP 1): label, zone, seats, shape and position on the 0–1000 grid. */
export function TableForm({ branchId, zones, table, onDone }: Props) {
  const t = useTranslations("Admin.settings");
  const { run, pending } = useActionRunner();
  const [draft, setDraft] = useState<Draft>(table ?? { ...EMPTY, zoneId: zones[0]?.id ?? null });
  const valid = draft.label.trim().length > 0 && draft.seatsMin >= 1 && draft.seatsMin <= draft.seatsMax;
  const num = (key: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...draft, [key]: Number(e.target.value) });

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        run(() => saveTable({ branchId, tableId: table?.id, ...draft, label: draft.label.trim() }), { success: t("saved"), onDone });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-4">
        <label className={LABEL}>
          {t("table.label")}
          <input value={draft.label} onChange={(e) => setDraft({ ...draft, label: e.target.value })} maxLength={12} required className={INPUT} />
        </label>
        <label className={LABEL}>
          {t("table.zone")}
          <select value={draft.zoneId ?? ""} onChange={(e) => setDraft({ ...draft, zoneId: e.target.value || null })} className={INPUT}>
            <option value="">{t("noZone")}</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t("table.seatsMin")}
          <input type="number" min={1} max={100} value={draft.seatsMin} onChange={num("seatsMin")} className={cx(INPUT, "tabular")} />
        </label>
        <label className={LABEL}>
          {t("table.seatsMax")}
          <input type="number" min={1} max={100} value={draft.seatsMax} onChange={num("seatsMax")} className={cx(INPUT, "tabular")} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-5">
        <label className={LABEL}>
          {t("table.shape")}
          <select value={draft.shape} onChange={(e) => setDraft({ ...draft, shape: e.target.value === "round" ? "round" : "rect" })} className={INPUT}>
            <option value="rect">{t("shape.rect")}</option>
            <option value="round">{t("shape.round")}</option>
          </select>
        </label>
        {(["x", "y", "w", "h"] as const).map((key) => (
          <label key={key} className={LABEL}>
            {t(`table.${key}`)}
            <input
              type="number"
              min={key === "w" || key === "h" ? 20 : 0}
              max={key === "w" || key === "h" ? 400 : 1000}
              value={draft[key]}
              onChange={num(key)}
              className={cx(INPUT, "tabular")}
            />
          </label>
        ))}
      </div>
      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input type="checkbox" checked={draft.isActive} onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })} className="size-5 accent-plum" />
        {t("table.active")}
      </label>
      {!valid && draft.label.trim() && <p className="text-sm text-alert">{t("seatsInvalid")}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={pending || !valid} className={BUTTON.primary}>
          {t("save")}
        </button>
        <button type="button" onClick={onDone} className={cx(BUTTON.secondary, "min-h-13")}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
