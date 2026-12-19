import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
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

/** Dark operator bar: sets /platform apart from the light staff app at a glance. */
export function PlatformHeader({ locale, userName, crumbs = [] }: Props) {
  const t = platformTranslator(locale);
  return (
    <header className="sticky top-0 z-30 bg-coal text-white">
      <div className="mx-auto flex min-h-18 w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 md:px-8">
        <Link href="/platform" className="group flex items-center gap-3 rounded-md focus-visible:outline-lime">
          <LogoMark inverted className="size-12" />
          <span className="leading-tight">
            <Wordmark className="h-5.5" />
            <span className="block text-sm leading-none text-white/75">{t("shell.section")}</span>
          </span>
        </Link>
        {crumbs.length > 0 && (
          <nav aria-label={t("shell.breadcrumbs")} className="order-last w-full min-w-0 md:order-none md:ml-4 md:w-auto">
            <ol className="flex min-w-0 items-center gap-1.5 text-[15px] text-white/75">
              {crumbs.map((c, i) => (
                <li key={`${c.label}-${i}`} className="flex min-w-0 items-center gap-1.5">
                  {i > 0 && <ChevronRight aria-hidden size={16} strokeWidth={2.4} className="shrink-0 text-white/50" />}
                  {c.href ? (
                    <Link href={c.href} className="truncate rounded-sm underline-offset-4 hover:text-white hover:underline focus-visible:outline-lime">
                      {c.label}
                    </Link>
                  ) : (
                    <span aria-current="page" className="truncate font-semibold text-white">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden px-2 text-sm text-white/75 lg:inline">{userName}</span>
          <PlatformLocaleSwitch current={locale} />
          <PlatformLogout className="bg-coal-hi! text-white! hover:bg-coal-deep!" />
        </div>
      </div>
    </header>
  );
}
