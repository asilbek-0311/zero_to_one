"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setMyLocale } from "@/lib/admin/actions/preferences";
import { ADMIN_LOCALES, type AdminLocale } from "@/lib/admin/locales";
import { SEGMENT, cx } from "../ui/styles";

const LABEL: Record<AdminLocale, string> = { uz: "Oʻzbekcha", ru: "Русский" };

export function LocaleSwitch({ current }: { current: AdminLocale }) {
  const t = useTranslations("Admin.account");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" aria-label={t("language")} className={SEGMENT.track}>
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
          className={cx(SEGMENT.item, "flex-1 px-3", locale === current ? SEGMENT.on : SEGMENT.off)}
        >
          {LABEL[locale]}
        </button>
      ))}
    </div>
  );
}
