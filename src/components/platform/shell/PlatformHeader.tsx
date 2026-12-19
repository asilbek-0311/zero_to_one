import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
import type { AdminLocale } from "@/lib/admin/locales";
import { countPendingPlatformBookings } from "@/lib/platform/booking-queries";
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
  activeNav?: "restaurants" | "bookings" | "stats";
  pendingBookings?: number;
}

/** Dark operator bar: sets /platform apart from the light staff app at a glance. */
export async function PlatformHeader({ locale, userName, crumbs = [], activeNav = "restaurants", pendingBookings }: Props) {
  const t = platformTranslator(locale);
  const pending = pendingBookings ?? (await countPendingPlatformBookings());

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

        <nav aria-label={t("shell.section")} className="flex items-center gap-1 rounded-full bg-coal-hi p-1">
          <Link
            href="/platform"
            aria-current={activeNav === "restaurants" && crumbs.length === 0 ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-lime ${
              activeNav === "restaurants" ? "bg-surface text-ink" : "text-white/80 hover:text-white"
            }`}
          >
            {t("shell.navRestaurants")}
          </Link>
          <Link
            href="/platform/bookings"
            aria-current={activeNav === "bookings" ? "page" : undefined}
            className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-lime ${
              activeNav === "bookings" ? "bg-surface text-ink" : "text-white/80 hover:text-white"
            }`}
          >
            {t("shell.navBookings")}
            {pending > 0 && (
              <span className="inline-flex min-w-5.5 items-center justify-center rounded-full bg-lime px-1.5 py-0.5 text-xs font-extrabold text-ink tabular">
                {pending}
              </span>
            )}
          </Link>
          <Link
            href="/platform/stats"
            aria-current={activeNav === "stats" ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-lime ${
              activeNav === "stats" ? "bg-surface text-ink" : "text-white/80 hover:text-white"
            }`}
          >
            {t("shell.navStats")}
          </Link>
        </nav>

        {crumbs.length > 0 && (
          <nav aria-label={t("shell.breadcrumbs")} className="order-last w-full min-w-0 md:order-none md:ml-2 md:w-auto">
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
