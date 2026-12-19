"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { BUTTON, INPUT, LABEL, cx } from "@/components/admin/ui/styles";
import type { FloorZone } from "@/lib/admin/types";
import { createTablesBatchAction } from "@/lib/platform/actions/floor";
import { tableBatchSchema } from "@/lib/platform/schemas";
import { batchLabels } from "@/lib/platform/table-batch";
import { usePlatformAction } from "../ui/PlatformToast";

interface Props {
  branchId: string;
  zones: FloorZone[];
  /** Next free number, so a second batch continues the sequence. */
  nextNumber: number;
}

const NUM = cx(INPUT, "tabular-nums");

/** "Add 8 tables T1–T8 for 2–4 guests in the hall" in one go. */
export function TableBatchForm({ branchId, zones, nextNumber }: Props) {
  const t = useTranslations("Platform.floor");
  const { run, pending } = usePlatformAction();
  const [form, setForm] = useState({
    zoneId: zones[0]?.id ?? "",
    prefix: "T",
    from: nextNumber,
    count: 6,
    seatsMin: 2,
    seatsMax: 4,
    shape: "rect" as "rect" | "round",
  });
  const input = { ...form, branchId, zoneId: form.zoneId || null };
  const parsed = tableBatchSchema.safeParse(input);
  const labels = parsed.success ? batchLabels(parsed.data) : [];
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!parsed.success) return;
        run(() => createTablesBatchAction(parsed.data), {
          success: t("batchCreated", { count: parsed.data.count }),
          onDone: () => set("from", parsed.data.from + parsed.data.count),
        });
      }}
      className="flex flex-col gap-3 rounded-md border border-dashed border-hairline-strong bg-ivory/60 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
        <label className={cx(LABEL, "sm:col-span-3 lg:col-span-2")}>
          {t("zone")}
          <select className={INPUT} value={form.zoneId} onChange={(e) => set("zoneId", e.target.value)}>
            <option value="">{t("noZone")}</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </label>
        <label className={LABEL}>
          {t("prefix")}
          <input className={INPUT} value={form.prefix} maxLength={6} onChange={(e) => set("prefix", e.target.value)} />
        </label>
        <label className={LABEL}>
          {t("from")}
          <input type="number" min={1} max={999} className={NUM} value={form.from} onChange={(e) => set("from", Number(e.target.value))} />
        </label>
        <label className={LABEL}>
          {t("count")}
          <input type="number" min={1} max={50} className={NUM} value={form.count} onChange={(e) => set("count", Number(e.target.value))} />
        </label>
        <label className={LABEL}>
          {t("seatsMin")}
          <input type="number" min={1} max={100} className={NUM} value={form.seatsMin} onChange={(e) => set("seatsMin", Number(e.target.value))} />
        </label>
        <label className={LABEL}>
          {t("seatsMax")}
          <input type="number" min={1} max={100} className={NUM} value={form.seatsMax} onChange={(e) => set("seatsMax", Number(e.target.value))} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div role="radiogroup" aria-label={t("shape")} className="inline-flex rounded-md bg-cream p-1">
          {(["rect", "round"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={form.shape === s}
              onClick={() => set("shape", s)}
              className={cx(
                "min-h-9 rounded-sm px-3 text-sm font-semibold",
                form.shape === s ? "bg-surface text-ink shadow-[0_1px_3px_rgba(20,33,28,0.12)]" : "text-muted",
              )}
            >
              {t(`shapes.${s}`)}
            </button>
          ))}
        </div>
        <p className="min-w-0 flex-1 truncate text-sm text-muted" aria-live="polite">
          {parsed.success ? t("preview", { first: labels[0], last: labels.at(-1) ?? "", count: labels.length }) : t("batchInvalid")}
        </p>
        <button type="submit" disabled={pending || !parsed.success} className={BUTTON.primary}>
          {t("createBatch")}
        </button>
      </div>
    </form>
  );
}
