"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUTTON, cx } from "@/components/admin/ui/styles";

export function PlatformLogout({ className }: { className?: string }) {
  const t = useTranslations("Platform.shell");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/platform");
      router.refresh();
    }
  }

  return (
    <button type="button" onClick={logout} disabled={busy} className={cx(BUTTON.danger, className)}>
      {t("logout")}
    </button>
  );
}
