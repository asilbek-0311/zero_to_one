"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { BUTTON, INPUT, cx } from "@/components/admin/ui/styles";
import type { FloorTable, FloorZone } from "@/lib/admin/types";
import { deleteZoneAction, saveZoneAction } from "@/lib/platform/actions/floor";
import { usePlatformAction } from "../ui/PlatformToast";

interface Props {
  branchId: string;
  zones: FloorZone[];
  tables: FloorTable[];
}

/** Zones (halls, terrace, ...) with their table counts. Rename inline, add, delete. */
export function ZonesEditor({ branchId, zones, tables }: Props) {
  const t = useTranslations("Platform.floor");
  const { run, pending } = usePlatformAction();
  const [newZone, setNewZone] = useState("");
  const countIn = (zoneId: string) => tables.filter((tb) => tb.zoneId === zoneId).length;

  return (
    <div className="flex flex-col gap-2">
      {zones.length === 0 && <p className="text-sm text-muted">{t("noZones")}</p>}
      <ul className="flex flex-col gap-1.5">
        {zones.map((z) => (
          <ZoneRow
            key={`${z.id}-${z.name}`}
            zone={z}
            count={countIn(z.id)}
            disabled={pending}
            onSave={(name) => run(() => saveZoneAction({ branchId, zoneId: z.id, name, sort: z.sort }), { success: t("saved") })}
            onDelete={() => run(() => deleteZoneAction({ branchId, zoneId: z.id }), { success: t("deleted") })}
          />
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!newZone.trim()) return;
          run(() => saveZoneAction({ branchId, name: newZone.trim(), sort: zones.length }), {
            success: t("saved"),
            onDone: () => setNewZone(""),
          });
        }}
        className="flex gap-2"
      >
        <input
          className={cx(INPUT, "text-sm")}
          value={newZone}
          onChange={(e) => setNewZone(e.target.value)}
          placeholder={t("zonePlaceholder")}
          aria-label={t("zoneName")}
          maxLength={60}
        />
        <button type="submit" disabled={pending || !newZone.trim()} className={BUTTON.secondary}>
          + {t("addZone")}
        </button>
      </form>
    </div>
  );
}

interface RowProps {
  zone: FloorZone;
  count: number;
  disabled: boolean;
  onSave: (name: string) => void;
  onDelete: () => void;
}

function ZoneRow({ zone, count, disabled, onSave, onDelete }: RowProps) {
  const t = useTranslations("Platform.floor");
  const [name, setName] = useState(zone.name);
  const dirty = name.trim() !== zone.name && name.trim() !== "";
  return (
    <li className="flex items-center gap-2 rounded-md border border-hairline bg-surface px-2 py-1">
      <input
        className="min-h-10 min-w-0 flex-1 rounded-sm bg-transparent px-2 text-sm font-semibold outline-none focus-visible:bg-ivory"
        value={name}
        onChange={(e) => setName(e.target.value)}
        aria-label={t("zoneName")}
        maxLength={60}
      />
      <span className="text-xs text-muted tabular-nums">{t("tablesCount", { count })}</span>
      {dirty && (
        <button type="button" disabled={disabled} onClick={() => onSave(name.trim())} className={cx(BUTTON.outline, "min-h-9")}>
          {t("save")}
        </button>
      )}
      <button type="button" disabled={disabled} onClick={onDelete} className={cx(BUTTON.danger, "min-h-9")}>
        {t("delete")}
      </button>
    </li>
  );
}
