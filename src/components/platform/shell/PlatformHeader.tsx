import Link from "next/link";
import type { AdminLocale } from "@/lib/admin/locales";
import { platformTranslator } from "@/lib/platform/i18n";
import { PlatformLocaleSwitch } from "./PlatformLocaleSwitch";
import { PlatformLogout } from "./PlatformLogout";

export interface Crumb {
  label: string;
  href?: string;
}

interface Props {
  locale: AdminLocale;
  userName: string;
  crumbs?: Crumb[];
}

/** Dark operator bar: sets /platform apart from the ivory staff app at a glance. */
export function PlatformHeader({ locale, userName, crumbs = [] }: Props) {
  const t = platformTranslator(locale);
  return (
    <header className="sticky top-0 z-30 border-b border-black/10 bg-green-950 text-ivory">
      <div className="mx-auto flex min-h-14 w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-2 md:px-8">
        <Link href="/platform" className="flex items-center gap-2.5 rounded-sm focus-visible:outline-2 focus-visible:outline-gold">
          <span className="flex size-8 items-center justify-center rounded-sm bg-gold text-sm font-bold text-green-950">J</span>
          <span className="text-sm font-semibold tracking-wide">
            Joyband <span className="font-normal text-ivory/60">/ {t("shell.section")}</span>
          </span>
        </Link>
        {crumbs.length > 0 && (
          <nav aria-label={t("shell.breadcrumbs")} className="min-w-0">
            <ol className="flex min-w-0 items-center gap-2 text-sm text-ivory/70">
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className="text-ivory/30">
                    /
                  </span>
                  {c.href ? (
                    <Link href={c.href} className="truncate hover:text-ivory">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="truncate font-semibold text-ivory">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-ivory/70 sm:inline">{userName}</span>
          <PlatformLocaleSwitch current={locale} />
          <PlatformLogout className="min-h-9 border-white/15 bg-transparent text-ivory hover:border-alert/60 hover:bg-alert/20" />
        </div>
      </div>
    </header>
  );
}
