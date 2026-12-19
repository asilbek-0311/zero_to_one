"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { cx } from "@/components/admin/ui/styles";
import { ADMIN_LOCALES, type AdminLocale } from "@/lib/admin/locales";
import { setPlatformLocaleAction } from "@/lib/platform/actions/restaurants";

const LABEL: Record<AdminLocale, string> = { uz: "Oʻz", ru: "Рус" };

export function PlatformLocaleSwitch({ current }: { current: AdminLocale }) {
  const t = useTranslations("Platform.shell");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className="flex rounded-md bg-white/10 p-0.5">
      {ADMIN_LOCALES.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          aria-pressed={locale === current}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const res = await setPlatformLocaleAction(locale);
              if (res.ok) router.refresh();
            })
          }
          className={cx(
            "h-8 rounded-sm px-2.5 text-xs font-semibold transition-colors",
            locale === current ? "bg-ivory text-green-950" : "text-ivory/70 hover:text-ivory",
          )}
        >
          {LABEL[locale]}
        </button>
      ))}
    </div>
  );
}
