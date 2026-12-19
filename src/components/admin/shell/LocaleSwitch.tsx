"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setMyLocale } from "@/lib/admin/actions/preferences";
import { ADMIN_LOCALES, type AdminLocale } from "@/lib/admin/locales";
import { cx } from "../ui/styles";

const LABEL: Record<AdminLocale, string> = { uz: "Oʻzbekcha", ru: "Русский" };

export function LocaleSwitch({ current }: { current: AdminLocale }) {
  const t = useTranslations("Admin.account");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-md bg-cream p-0.5">
      {ADMIN_LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await setMyLocale(locale);
              if (res.ok) router.refresh();
            })
          }
          className={cx(
            "h-9 rounded-sm px-3 text-xs font-semibold transition-colors",
            locale === current ? "bg-surface text-ink shadow-[0_1px_3px_rgba(20,33,28,0.12)]" : "text-muted hover:text-ink",
          )}
        >
          {LABEL[locale]}
        </button>
      ))}
    </div>
  );
}
