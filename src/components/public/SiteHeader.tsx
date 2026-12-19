import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { LocaleSwitcher, LocaleSwitcherFallback } from "./LocaleSwitcher";

export function SiteHeader() {
  const t = useTranslations("Nav");
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/75">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 md:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 rounded-md"
          aria-label={`Joyband — ${t("home")}`}
        >
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-[12px] border border-orchid bg-plum tracking-tight text-xl leading-none text-orchid-soft transition-transform duration-300 ease-out-expo group-hover:-rotate-6"
          >
            J
          </span>
          <span className="tracking-tight text-[26px] leading-none font-semibold tracking-tight text-ink">Joyband</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav aria-label={t("main")}>
            <Link
              href="/me"
              className="flex h-10 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap text-violet transition-colors hover:bg-orchid-soft"
            >
              {t("myBookings")}
            </Link>
          </nav>
          <Suspense fallback={<LocaleSwitcherFallback />}>
            <LocaleSwitcher />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
