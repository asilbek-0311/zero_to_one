"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { saveBookingSettings } from "@/lib/admin/actions/settings";
import { bookingSettingsSchema, type BookingSettings } from "@/lib/booking-settings";
import { BUTTON, INPUT, LABEL, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";
import { Section } from "./Section";

type NumberKey = Exclude<keyof BookingSettings, "autoConfirm" | "durationByParty">;

const FIELDS: { key: NumberKey; min: number; max: number }[] = [
  { key: "slotMinutes", min: 5, max: 120 },
  { key: "bufferMinutes", min: 0, max: 120 },
  { key: "minNoticeMinutes", min: 0, max: 10080 },
  { key: "maxDaysAhead", min: 1, max: 365 },
  { key: "maxPartyOnline", min: 1, max: 100 },
  { key: "cancelCutoffMinutes", min: 0, max: 10080 },
  { key: "holdMinutes", min: 5, max: 60 },
  { key: "clearingMinutes", min: 0, max: 120 },
  { key: "walkInMinMinutes", min: 15, max: 600 },
  { key: "lastBookingBeforeCloseMinutes", min: 0, max: 600 },
];

/** SPEC 6.1 booking rules, validated with the same zod schema the server uses. */
export function BookingSettingsForm({ branchId, initial }: { branchId: string; initial: BookingSettings }) {
  const t = useTranslations("Admin.settings");
  const { run, pending } = useActionRunner();
  const [values, setValues] = useState<BookingSettings>(initial);
  const [error, setError] = useState(false);
  const durations = Object.entries(values.durationByParty);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bookingSettingsSchema.safeParse(values);
    setError(!parsed.success);
    if (parsed.success) run(() => saveBookingSettings({ branchId, settings: parsed.data }), { success: t("saved") });
  };

  return (
    <Section id="booking-rules" title={t("rulesTitle")} hint={t("rulesHint")}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <label className="flex min-h-11 items-center gap-3 rounded-md border border-hairline bg-surface px-4 py-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={values.autoConfirm}
            onChange={(e) => setValues({ ...values, autoConfirm: e.target.checked })}
            className="size-5 accent-green-800"
          />
          <span className="flex flex-col">
            {t("field.autoConfirm")}
            <span className="text-xs font-normal text-muted">{t("field.autoConfirmHint")}</span>
          </span>
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold">{t("durationTitle")}</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {durations.map(([key, minutes]) => (
              <label key={key} className={LABEL}>
                {t("durationFor", { party: key })}
                <input
                  type="number"
                  min={15}
                  max={600}
                  value={minutes}
                  onChange={(e) =>
                    setValues({ ...values, durationByParty: { ...values.durationByParty, [key]: Number(e.target.value) } })
                  }
                  className={cx(INPUT, "tabular")}
                />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {FIELDS.map(({ key, min, max }) => (
            <label key={key} className={LABEL}>
              {t(`field.${key}`)}
              <input
                type="number"
                min={min}
                max={max}
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: Number(e.target.value) })}
                className={cx(INPUT, "tabular")}
              />
            </label>
          ))}
        </div>
        {error && (
          <p role="alert" className="rounded-md bg-alert-soft px-3 py-2 text-sm font-medium text-alert">
            {t("invalid")}
          </p>
        )}
        <button type="submit" disabled={pending} className={cx(BUTTON.primary, "self-start")}>
          {t("save")}
        </button>
      </form>
    </Section>
  );
}
