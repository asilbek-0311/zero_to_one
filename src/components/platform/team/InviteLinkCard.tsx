"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { BUTTON, cx } from "@/components/admin/ui/styles";
import { resolveAdminLocale } from "@/lib/admin/locales";
import type { CreatedInvite } from "@/lib/platform/types";
import { formatDateTime } from "../ui/format";

const COPIED_MS = 2_000;

/**
 * The fresh invite link. Shown once: only its hash is stored, so after this
 * card is closed a new invite is needed (the old one can be revoked).
 */
export function InviteLinkCard({ invite, onClose }: { invite: CreatedInvite; onClose: () => void }) {
  const t = useTranslations("Platform.team");
  const locale = resolveAdminLocale(useLocale());
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(null), COPIED_MS);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.url);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div role="status" className="admin-fade-in flex flex-col gap-3 rounded-lg bg-orchid p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <p className="type-h3">{t("linkTitle")}</p>
          <p className="text-sm text-ink-2">
            {t("expires", { date: formatDateTime(invite.expiresAt, locale) })}, {t("linkOnce")}
          </p>
        </div>
        <button type="button" onClick={onClose} className={cx(BUTTON.white)}>
          {t("close")}
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          readOnly
          value={invite.url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={t("linkTitle")}
          className="min-h-12 min-w-0 flex-1 basis-56 rounded-md bg-surface px-4 text-sm"
        />
        <button type="button" onClick={copy} className={cx(BUTTON.primary, "min-h-12 text-sm!")}>
          {copied === "ok" ? t("copied") : copied === "failed" ? t("copyFailed") : t("copy")}
        </button>
        <a href={invite.url} target="_blank" rel="noreferrer" className={cx(BUTTON.white, "min-h-12")}>
          {t("openTelegram")}
        </a>
      </div>
    </div>
  );
}
