"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { cancelMyBookingAction } from "@/app/[locale]/me/actions";

/** Two-step cancel: ask, then confirm. Errors are shown inline. */
export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const t = useTranslations("Me");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await cancelMyBookingAction(bookingId);
        if (!result.ok) setError(result.code === "too_late" ? t("cancelTooLate") : t("cancelError"));
      } catch {
        setError(t("cancelError"));
      }
      setAsking(false);
    });
  }

  const base = "h-11 rounded-[12px] px-4 text-sm font-semibold transition-colors";

  return (
    <div className="flex flex-col gap-2">
      {asking ? (
        <div role="group" aria-label={t("cancelConfirm")} className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-alert">{t("cancelConfirm")}</span>
          <button type="button" onClick={confirm} disabled={pending} className={`${base} bg-alert text-white hover:bg-alert/90 disabled:opacity-70`}>
            {pending ? t("cancelling") : t("cancelYes")}
          </button>
          <button
            type="button"
            onClick={() => setAsking(false)}
            disabled={pending}
            className={`${base} border border-hairline bg-surface hover:border-green-800`}
          >
            {t("cancelNo")}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAsking(true)}
          className={`${base} w-fit border border-hairline bg-surface text-ink hover:border-alert hover:text-alert`}
        >
          {t("cancel")}
        </button>
      )}
      {error && (
        <p role="alert" className="text-sm text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
