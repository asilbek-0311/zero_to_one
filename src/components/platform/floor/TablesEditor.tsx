"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BUTTON, INVALID, cx } from "@/components/admin/ui/styles";
import type { FloorTable, FloorZone } from "@/lib/admin/types";
import { deleteTableAction, saveTableAction } from "@/lib/platform/actions/floor";
import { tableSchema } from "@/lib/platform/schemas";
import { usePlatformAction } from "../ui/PlatformToast";

interface Props {
  branchId: string;
  zones: FloorZone[];
  tables: FloorTable[];
}

const CELL_INPUT =
  "min-h-11 w-full rounded-sm bg-tile px-3 text-[15px] outline-none hover:bg-tile-strong focus-visible:bg-surface focus-visible:shadow-[inset_0_0_0_2px_var(--color-plum)]";

/** Spreadsheet-like table list: edit a row in place, save the row. Positions are arranged in the staff floor editor. */
export function TablesEditor({ branchId, zones, tables }: Props) {
  const t = useTranslations("Platform.floor");
  if (tables.length === 0) return <p className="rounded-md bg-tile px-4 py-3 text-[15px] text-ink-2">{t("noTables")}</p>;

  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="border-b border-line text-left text-[13px] text-muted">
          <tr>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("label")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("zone")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("seatsMin")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("seatsMax")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("shape")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium">{t("active")}</th>
            <th scope="col" className="px-2 py-2.5 font-medium"><span className="sr-only">{t("actions")}</span></th>
          </tr>
        </thead>
        <tbody>
          {tables.map((table) => (
            <TableRow key={`${table.id}-${table.label}-${table.zoneId}-${table.seatsMin}-${table.seatsMax}-${table.shape}-${table.isActive}`} branchId={branchId} zones={zones} table={table} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableRow({ branchId, zones, table }: { branchId: string; zones: FloorZone[]; table: FloorTable }) {
  const t = useTranslations("Platform.floor");
  const { run, pending } = usePlatformAction();
  const [row, setRow] = useState({
    label: table.label,
    zoneId: table.zoneId ?? "",
    seatsMin: table.seatsMin,
    seatsMax: table.seatsMax,
    shape: table.shape,
    isActive: table.isActive,
  });
  const set = <K extends keyof typeof row>(key: K, value: (typeof row)[K]) => setRow((r) => ({ ...r, [key]: value }));
  const parsed = tableSchema.safeParse({ ...row, branchId, tableId: table.id, zoneId: row.zoneId || null });
  const dirty =
    row.label !== table.label ||
    (row.zoneId || null) !== table.zoneId ||
    row.seatsMin !== table.seatsMin ||
    row.seatsMax !== table.seatsMax ||
    row.shape !== table.shape ||
    row.isActive !== table.isActive;

  return (
    <tr className={cx("border-b border-line last:border-0", !row.isActive && "text-muted", dirty && "bg-orchid-note/50")}>
      <td className="px-1 py-1">
        <input className={cx(CELL_INPUT, "font-semibold")} value={row.label} maxLength={12} aria-label={t("label")} onChange={(e) => set("label", e.target.value)} />
      </td>
      <td className="px-1 py-1">
        <select className={CELL_INPUT} value={row.zoneId} aria-label={t("zone")} onChange={(e) => set("zoneId", e.target.value)}>
          <option value="">{t("noZone")}</option>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
      </td>
      <td className="w-20 px-1 py-1">
        <input type="number" min={1} max={100} className={cx(CELL_INPUT, "tabular-nums")} aria-label={t("seatsMin")} value={row.seatsMin} onChange={(e) => set("seatsMin", Number(e.target.value))} />
      </td>
      <td className="w-20 px-1 py-1">
        <input type="number" min={1} max={100} className={cx(CELL_INPUT, "tabular-nums", !parsed.success && INVALID)} aria-label={t("seatsMax")} value={row.seatsMax} onChange={(e) => set("seatsMax", Number(e.target.value))} />
      </td>
      <td className="px-1 py-1">
        <select className={CELL_INPUT} value={row.shape} aria-label={t("shape")} onChange={(e) => set("shape", e.target.value as "rect" | "round")}>
          <option value="rect">{t("shapes.rect")}</option>
          <option value="round">{t("shapes.round")}</option>
        </select>
      </td>
      <td className="px-2 py-1">
        <input type="checkbox" className="size-5 accent-plum" checked={row.isActive} aria-label={t("active")} onChange={(e) => set("isActive", e.target.checked)} />
      </td>
      <td className="px-1 py-1 text-right whitespace-nowrap">
        {dirty && (
          <button
            type="button"
            disabled={pending || !parsed.success}
            onClick={() => parsed.success && run(() => saveTableAction(parsed.data), { success: t("saved") })}
            className={cx(BUTTON.outline, "min-h-11")}
          >
            {t("save")}
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => deleteTableAction({ branchId, tableId: table.id }), { success: t("deleted") })}
          className={cx(BUTTON.ghost, "min-h-11 hover:text-alert")}
          aria-label={t("deleteTable", { label: table.label })}
        >
          <X aria-hidden size={18} strokeWidth={2.4} />
        </button>
      </td>
    </tr>
  );
}
