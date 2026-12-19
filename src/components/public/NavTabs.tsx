"use client";

import { CalendarCheck, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const TABS = [
  { href: "/", key: "restaurants", Icon: Store },
  { href: "/me", key: "myBookings", Icon: CalendarCheck },
] as const;

/** The restaurant list lives on the home page and on city pages such as /tashkent. */
const NOT_A_CITY = ["/me", "/privacy", "/terms"];
function isActiveTab(href: string, pathname: string | null): boolean {
  if (pathname === null) return false;
  if (pathname === href) return true;
  return href === "/" && pathname.split("/").length === 2 && !NOT_A_CITY.includes(pathname);
}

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
          const active = isActiveTab(href, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap transition-colors ${
                  active ? "bg-coal text-white" : "text-ink hover:bg-tile"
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
 * Phones: a bar along the bottom edge with one highlighted tab, within reach of
 * the thumb. It touches the edge so no half-hidden fields show underneath.
 * A restaurant page shows its own "book" button there instead.
 */
export function MobileTabBar() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  if (pathname.startsWith("/r/")) return null;
  return (
    <nav
      aria-label={t("main")}
      className="fixed inset-x-0 bottom-0 z-30 rounded-t-lg bg-coal px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-2 gap-1">
        {TABS.map(({ href, key, Icon }) => {
          const active = isActiveTab(href, pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-13 items-center justify-center gap-2 rounded-[20px] text-[15px] font-bold whitespace-nowrap transition-colors ${
                  active ? "bg-lime text-ink" : "text-white"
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
