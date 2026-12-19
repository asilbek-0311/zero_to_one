"use client";

import { useTranslations } from "next-intl";

const STEPS = [1, 2, 3] as const;

/** Three segments: done is plum, now is orchid, ahead is pale. */
export function StepBar({ step }: { step: 1 | 2 | 3 }) {
  const t = useTranslations("Booking");
  return (
    <div className="flex flex-col gap-2">
      <div aria-hidden="true" className="grid grid-cols-3 gap-2">
        {STEPS.map((n) => (
          <span
            key={n}
            className={`h-2 rounded-full transition-colors duration-300 ${n < step ? "bg-plum" : n === step ? "bg-orchid" : "bg-tile"}`}
          />
        ))}
      </div>
      <p className="text-sm text-muted">{t("step", { n: step, total: STEPS.length })}</p>
    </div>
  );
}
