"use client";

import { Armchair, CalendarDays, Settings2, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui/styles";

const ICONS = { floor: Armchair, bookings: CalendarDays, guests: UsersRound, settings: Settings2 } as const;

export interface NavItem {
  icon: keyof typeof ICONS;
  href: string;
  label: string;
  exact?: boolean;
}

const isActive = (item: NavItem, pathname: string) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));

/** Tablets and computers: the menu in the top bar. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="hidden shrink-0 rounded-full bg-surface p-1 md:flex">
      {items.map((item) => {
        const active = isActive(item, pathname);
        const Icon = ICONS[item.icon];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
              active ? "bg-plum text-white" : "text-ink hover:bg-tile",
            )}
          >
            <Icon aria-hidden size={18} strokeWidth={2.2} className="hidden shrink-0 xl:block" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones: the same menu as a bottom bar, the open page with its name. */
export function TabBar({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="shrink-0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden">
      <ul className="flex justify-between gap-1 rounded-lg bg-plum p-2">
        {items.map((item) => {
          const active = isActive(item, pathname);
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href} className={active ? "flex-[1.8]" : "flex-1"}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
                className={cx(
                  "flex h-12 items-center justify-center gap-2 rounded-[20px] text-sm font-bold whitespace-nowrap",
                  active ? "bg-orchid text-ink" : "text-white",
                )}
              >
                <Icon aria-hidden size={22} strokeWidth={2.1} className="shrink-0" />
                {active && item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
