"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function LogoutButton() {
  const t = useTranslations("Me");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          router.refresh();
        })
      }
      className="h-11 rounded-[12px] border border-hairline bg-surface px-4 text-sm font-semibold text-alert transition-colors hover:border-alert disabled:opacity-60"
    >
      {t("logout")}
    </button>
  );
}
