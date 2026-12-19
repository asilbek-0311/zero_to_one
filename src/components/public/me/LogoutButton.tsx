"use client";

import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { BTN } from "@/components/ui/styles";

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
      className={BTN.white}
    >
      <LogOut aria-hidden size={18} strokeWidth={2.3} />
      {t("logout")}
    </button>
  );
}
