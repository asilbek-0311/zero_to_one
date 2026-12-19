"use client";

import { CalendarCheck, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const TABS = [
  { href: "/", key: "restaurants", Icon: Store },
  { href: "/me", key: "myBookings", Icon: CalendarCheck },
] as const;

/** Wide screens: the main menu in the header. */
export function HeaderTabs() {
  return <HeaderTabsView pathname={usePathname()} />;
}

/** Also the static fallback while the header waits for the URL (no active tab). */
export function HeaderTabsView({ pathname }: { pathname: string | null }) {
  const t = useTranslations("Nav");
  return (
    <nav aria-label={t("main")} className="hidden rounded-full bg-surface p-1.5 md:block">
      <ul className="flex gap-1">
        {TABS.map(({ href, key, Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                  active ? "bg-plum text-white" : "text-ink hover:bg-tile"
                }`}
              >
                <Icon aria-hidden size={18} strokeWidth={2.2} />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * Phones: a floating bar with one highlighted tab, within reach of the thumb.
 * A restaurant page shows its own "book" button there instead.
 */
export function MobileTabBar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  if (pathname.startsWith("/r/")) return null;
  return (
    <nav
      aria-label={t("main")}
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-sm rounded-lg bg-plum p-2 shadow-float md:hidden"
    >
      <ul className="grid grid-cols-2 gap-1">
        {TABS.map(({ href, key, Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-13 items-center justify-center gap-2 rounded-[20px] text-[15px] font-bold whitespace-nowrap transition-colors ${
                  active ? "bg-orchid text-ink" : "text-white"
                }`}
              >
                <Icon aria-hidden size={21} strokeWidth={2.2} />
                {t(key)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
