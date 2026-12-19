"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { deleteTable, deleteZone, saveZone } from "@/lib/admin/actions/settings";
import type { FloorTable, FloorZone } from "@/lib/admin/types";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT, INPUT_ON_PAGE, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";
import { Section } from "./Section";
import { TableForm } from "./TableForm";

interface Props {
  branchId: string;
  zones: FloorZone[];
  tables: FloorTable[];
}

/** Floor plan setup as a simple form (SPEC-MVP 1): zones, then tables. Drag and drop comes later. */
export function FloorSetup({ branchId, zones, tables }: Props) {
  const t = useTranslations("Admin.settings");
  const { run, pending } = useActionRunner();
  const [newZone, setNewZone] = useState("");
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const zoneName = (id: string | null) => zones.find((z) => z.id === id)?.name ?? t("noZone");

  const confirmThen = (key: string, action: () => void) => {
    if (armed !== key) {
      setArmed(key);
      return;
    }
    setArmed(null);
    action();
  };

  return (
    <>
      <Section id="zones" title={t("zonesTitle")} hint={t("zonesHint")}>
        <ul className="flex flex-col gap-2">
          {zones.map((z) => (
            <ZoneRow
              key={z.id}
              zone={z}
              busy={pending}
              armed={armed === `zone-${z.id}`}
              onSave={(name, sort) => run(() => saveZone({ branchId, zoneId: z.id, name, sort }), { success: t("saved") })}
              onDelete={() => confirmThen(`zone-${z.id}`, () => run(() => deleteZone({ branchId, zoneId: z.id }), { success: t("deleted") }))}
            />
          ))}
        </ul>
        <form
          className="mt-4 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newZone.trim()) return;
            run(() => saveZone({ branchId, name: newZone.trim(), sort: zones.length }), {
              success: t("saved"),
              onDone: () => setNewZone(""),
            });
          }}
        >
          <input
            value={newZone}
            onChange={(e) => setNewZone(e.target.value)}
            maxLength={60}
            placeholder={t("zonePlaceholder")}
            aria-label={t("zoneName")}
            className={cx(INPUT, "min-w-48 flex-1 sm:max-w-xs")}
          />
          <button type="submit" disabled={pending || !newZone.trim()} className={BUTTON.outline}>
            <Plus aria-hidden size={18} strokeWidth={2.6} /> {t("addZone")}
          </button>
        </form>
      </Section>

      <Section id="tables" title={t("tablesTitle")} hint={t("tablesHint")}>
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[15px]">
            <thead className="text-[13px] text-muted">
              <tr className="border-b border-line">
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("table.label")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("table.zone")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("table.seats")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold">{t("table.shape")}</th>
                <th scope="col" className="px-3 py-2.5 font-semibold"><span className="sr-only">{t("actions")}</span></th>
              </tr>
            </thead>
            <tbody>
              {tables.map((table) =>
                editing === table.id ? (
                  <tr key={table.id} className="border-b border-line">
                    <td colSpan={5} className="py-4">
                      <TableForm branchId={branchId} zones={zones} table={table} onDone={() => setEditing(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={table.id} className={cx("border-b border-line last:border-b-0", !table.isActive && "text-muted")}>
                    <td className="px-3 py-2 font-bold">
                      {table.label} {!table.isActive && <Chip tone="quiet">{t("inactive")}</Chip>}
                    </td>
                    <td className="px-3 py-2">{zoneName(table.zoneId)}</td>
                    <td className="px-3 py-2 tabular">
                      {table.seatsMin}–{table.seatsMax}
                    </td>
                    <td className="px-3 py-2">{t(`shape.${table.shape}`)}</td>
                    <td className="px-3 py-2">
                      <span className="flex justify-end gap-1.5">
                        <button type="button" onClick={() => setEditing(table.id)} className={BUTTON.secondary}>
                          {t("edit")}
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            confirmThen(`table-${table.id}`, () =>
                              run(() => deleteTable({ branchId, tableId: table.id }), { success: t("deleted") }),
                            )
                          }
                          className={armed === `table-${table.id}` ? BUTTON.armed : BUTTON.danger}
                        >
                          {armed === `table-${table.id}` ? t("confirmDelete") : t("delete")}
                        </button>
                      </span>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
          {tables.length === 0 && <p className="p-6 text-center text-sm text-muted">{t("noTables")}</p>}
        </div>
        {editing === "new" ? (
          <div className="mt-4 border-t border-line pt-5">
            <TableForm branchId={branchId} zones={zones} table={null} onDone={() => setEditing(null)} />
          </div>
        ) : (
          <button type="button" onClick={() => setEditing("new")} className={cx(BUTTON.outline, "mt-3")}>
            <Plus aria-hidden size={18} strokeWidth={2.6} /> {t("addTable")}
          </button>
        )}
      </Section>
    </>
  );
}

interface ZoneRowProps {
  zone: FloorZone;
  busy: boolean;
  armed: boolean;
  onSave: (name: string, sort: number) => void;
  onDelete: () => void;
}

function ZoneRow({ zone, busy, armed, onSave, onDelete }: ZoneRowProps) {
  const t = useTranslations("Admin.settings");
  const [name, setName] = useState(zone.name);
  const [sort, setSort] = useState(zone.sort);
  const dirty = name.trim() !== zone.name || sort !== zone.sort;

  return (
    <li className="flex flex-wrap items-center gap-2 rounded-md bg-tile p-2">
      <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} aria-label={t("zoneName")} className={cx(INPUT_ON_PAGE, "min-w-40 max-w-xs flex-1")} />
      <input
        type="number"
        value={sort}
        min={0}
        max={999}
        onChange={(e) => setSort(Number(e.target.value))}
        aria-label={t("zoneOrder")}
        className={cx(INPUT_ON_PAGE, "w-22! tabular")}
      />
      {dirty && (
        <button type="button" disabled={busy || !name.trim()} onClick={() => onSave(name.trim(), sort)} className={BUTTON.outline}>
          {t("save")}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={onDelete}
        className={cx(armed ? BUTTON.armed : BUTTON.danger, "ml-auto", !armed && "bg-surface")}
      >
        {armed ? t("confirmDelete") : t("delete")}
      </button>
    </li>
  );
}
