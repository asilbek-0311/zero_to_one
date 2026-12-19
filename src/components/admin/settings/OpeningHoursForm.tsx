"use client";

import { Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { saveOpeningHours } from "@/lib/admin/actions/settings";
import { openingHoursSchema, WEEKDAYS, type OpeningHours, type OpeningInterval, type Weekday } from "@/lib/hours";
import { BUTTON, INPUT_ON_PAGE, NOTE, cx } from "../ui/styles";
import { useActionRunner } from "../useActionRunner";
import { Section } from "./Section";

const MAX_INTERVALS = 2;
const DEFAULT_INTERVAL: OpeningInterval = { open: "11:00", close: "23:00" };

/** Opening hours per weekday, up to two intervals (e.g. lunch and dinner). Close before open = after midnight. */
export function OpeningHoursForm({ branchId, initial }: { branchId: string; initial: OpeningHours }) {
  const t = useTranslations("Admin.settings");
  const { run, pending } = useActionRunner();
  const [hours, setHours] = useState<OpeningHours>(initial);
  const [error, setError] = useState(false);

  const setDay = (day: Weekday, intervals: OpeningInterval[]) => setHours({ ...hours, [day]: intervals });
  const copyToAll = (day: Weekday) =>
    setHours(Object.fromEntries(WEEKDAYS.map((d) => [d, [...(hours[day] ?? [])]])) as OpeningHours);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = openingHoursSchema.safeParse(hours);
    setError(!parsed.success);
    if (parsed.success) run(() => saveOpeningHours({ branchId, hours: parsed.data }), { success: t("saved") });
  };

  return (
    <Section id="opening-hours" title={t("hoursTitle")} hint={t("hoursHint")}>
      <form onSubmit={submit} className="flex flex-col gap-2">
        {WEEKDAYS.map((day) => {
          const intervals = hours[day] ?? [];
          const closed = intervals.length === 0;
          return (
            <div
              key={day}
              className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-tile px-4 py-2.5"
            >
              <span className="w-26 text-[15px] font-semibold">{t(`weekday.${day}`)}</span>
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!closed}
                  onChange={(e) => setDay(day, e.target.checked ? [DEFAULT_INTERVAL] : [])}
                  className="size-5 accent-plum"
                />
                {closed ? t("closed") : t("open")}
              </label>
              {intervals.map((iv, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  <input
                    type="time"
                    aria-label={t("opens")}
                    value={iv.open}
                    onChange={(e) => setDay(day, intervals.map((x, j) => (j === i ? { ...x, open: e.target.value } : x)))}
                    className={cx(INPUT_ON_PAGE, "w-30! tabular")}
                  />
                  <span aria-hidden>–</span>
                  <input
                    type="time"
                    aria-label={t("closes")}
                    value={iv.close}
                    onChange={(e) => setDay(day, intervals.map((x, j) => (j === i ? { ...x, close: e.target.value } : x)))}
                    className={cx(INPUT_ON_PAGE, "w-30! tabular")}
                  />
                  {i > 0 && (
                    <button
                      type="button"
                      aria-label={t("removeInterval")}
                      onClick={() => setDay(day, intervals.filter((_, j) => j !== i))}
                      className={cx(BUTTON.ghost, "w-11 px-0")}
                    >
                      <X aria-hidden size={18} strokeWidth={2.4} />
                    </button>
                  )}
                </span>
              ))}
              <span className="ml-auto flex gap-1">
                {!closed && intervals.length < MAX_INTERVALS && (
                  <button
                    type="button"
                    onClick={() => setDay(day, [...intervals, { open: "18:00", close: "23:00" }])}
                    className={cx(BUTTON.ghost, "hover:bg-surface")}
                  >
                    <Plus aria-hidden size={17} strokeWidth={2.6} /> {t("addInterval")}
                  </button>
                )}
                <button type="button" onClick={() => copyToAll(day)} className={cx(BUTTON.ghost, "hover:bg-surface")}>
                  {t("copyToAll")}
                </button>
              </span>
            </div>
          );
        })}
        {error && (
          <p role="alert" className={NOTE.alert}>
            {t("invalid")}
          </p>
        )}
        <button type="submit" disabled={pending} className={cx(BUTTON.primary, "mt-2 self-start")}>
          {t("save")}
        </button>
      </form>
    </Section>
  );
}
