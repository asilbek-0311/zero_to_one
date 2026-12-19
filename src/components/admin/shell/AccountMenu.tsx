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
        className="flex size-12 items-center justify-center rounded-full bg-plum text-base font-extrabold text-orchid transition-colors hover:bg-plum-deep"
      >
        {initial}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t("menu")}
          className="admin-fade-in fixed top-20 right-3 z-40 flex w-76 flex-col gap-4 rounded-lg bg-surface p-5 shadow-float"
        >
          <div>
            <p className="type-h3">{name}</p>
            <p className="mt-0.5 text-sm text-muted">
              {role}, {branchName}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm text-muted">{t("language")}</span>
            <LocaleSwitch current={locale} />
          </div>
          <LogoutButton className="w-full" />
        </div>
      )}
    </div>
  );
}
