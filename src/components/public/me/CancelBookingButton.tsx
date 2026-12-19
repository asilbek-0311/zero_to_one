"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { cancelMyBookingAction } from "@/app/[locale]/me/actions";
import { Notice } from "@/components/ui/Notice";
import { BTN } from "@/components/ui/styles";

/** Two-step cancel: ask, then confirm. Errors are shown inline. */
export function CancelBookingButton({ bookingId, onOrchid = false }: { bookingId: string; onOrchid?: boolean }) {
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

  const quiet = onOrchid ? BTN.white : BTN.soft;

  return (
    <div className="flex flex-col items-start gap-3">
      {asking ? (
        <div role="group" aria-label={t("cancelConfirm")} className="flex flex-col gap-3">
          <span className="text-base font-bold">{t("cancelConfirm")}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={confirm} disabled={pending} className={`${BTN.primary} min-h-12`}>
              {pending ? t("cancelling") : t("cancelYes")}
            </button>
            <button type="button" onClick={() => setAsking(false)} disabled={pending} className={quiet}>
              {t("cancelNo")}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={quiet}>
          {t("cancel")}
        </button>
      )}
      {error && <Notice role="alert">{error}</Notice>}
    </div>
  );
}
