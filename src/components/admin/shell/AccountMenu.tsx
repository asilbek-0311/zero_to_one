"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { AdminLocale } from "@/lib/admin/locales";
import { LocaleSwitch } from "./LocaleSwitch";
import { LogoutButton } from "./LogoutButton";

interface Props {
  name: string;
  role: string;
  branchName: string;
  locale: AdminLocale;
}

export function AccountMenu({ name, role, branchName, locale }: Props) {
  const t = useTranslations("Admin.account");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("menu")}
        onClick={() => setOpen((v) => !v)}
        className="flex size-11 items-center justify-center rounded-full border border-hairline bg-cream text-base font-bold transition-colors hover:border-green-800/40"
      >
        {initial}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t("menu")}
          className="admin-fade-in fixed top-14 right-3 z-40 flex w-72 flex-col gap-3 rounded-md border border-hairline bg-surface p-4 shadow-[0_12px_32px_rgba(20,33,28,0.16)]"
        >
          <div>
            <p className="text-base font-bold">{name}</p>
            <p className="text-sm text-muted">
              {role} · {branchName}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-muted">{t("language")}</span>
            <LocaleSwitch current={locale} />
          </div>
          <LogoutButton className="w-full" />
        </div>
      )}
    </div>
  );
}
