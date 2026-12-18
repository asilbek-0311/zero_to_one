"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";

/** Published locales only; English pages fall back to Russian (SPEC-MVP 5). */
const SWITCHABLE = [
  { locale: "uz", label: "O'z" },
  { locale: "ru", label: "Ру" },
] as const;

interface LocaleLinksProps {
  pathname: string;
  query?: Record<string, string>;
}

function LocaleLinks({ pathname, query }: LocaleLinksProps) {
  const current = useLocale();
  const t = useTranslations("Nav");
  return (
    <nav aria-label={t("language")} className="flex items-center rounded-full border border-hairline bg-surface p-0.5">
      {SWITCHABLE.map(({ locale, label }) => {
        const active = current === locale;
        return (
          <Link
            key={locale}
            href={{ pathname, query }}
            locale={locale}
            hrefLang={locale}
            aria-current={active ? "true" : undefined}
            className={`flex h-9 min-w-11 items-center justify-center rounded-full px-3 text-[13px] font-semibold transition-colors duration-150 ${
              active ? "bg-green-800 text-white" : "text-ink hover:bg-cream"
            }`}
          >
            <span lang={locale}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Keeps the current path and query when switching language. */
export function LocaleSwitcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return <LocaleLinks pathname={pathname} query={Object.fromEntries(searchParams.entries())} />;
}

/** Static fallback while the switcher waits for the URL (prerender). */
export function LocaleSwitcherFallback() {
  return <LocaleLinks pathname="/" />;
}
