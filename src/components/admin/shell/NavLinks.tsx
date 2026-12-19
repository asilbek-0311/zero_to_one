"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "../ui/styles";

interface NavItem {
  href: string;
  label: string;
  exact?: boolean;
}

export function NavLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex shrink-0 gap-0.5">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex h-11 items-center rounded-sm px-3 text-sm font-semibold transition-colors",
              active ? "bg-cream text-ink" : "text-muted hover:bg-ivory hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
