"use client";

import { CalendarPlus, Footprints } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BUTTON, cx } from "../ui/styles";

/** "Booking" and "Walk-in" open the floor screen's panel through `?panel=`. Icons only on phones. */
export function QuickActions({ base }: { base: string }) {
  const t = useTranslations("Admin.floor");
  const pathname = usePathname();
  const search = useSearchParams();
  // Keep the date the host is looking at when the floor is already open.
  const date = pathname === base ? search.get("date") : null;
  const href = (panel: string) => `${base}?${new URLSearchParams({ ...(date ? { date } : {}), panel })}`;
  const size = "min-h-12 px-3.5 whitespace-nowrap lg:px-5";

  return (
    <>
      <Link href={href("new")} scroll={false} aria-label={t("newBooking")} className={cx(BUTTON.white, size)}>
        <CalendarPlus aria-hidden size={20} strokeWidth={2.2} />
        <span className="hidden lg:inline">{t("newBooking")}</span>
      </Link>
      <Link href={href("walkin")} scroll={false} aria-label={t("walkIn")} className={cx(BUTTON.primary, size, "text-sm")}>
        <Footprints aria-hidden size={20} strokeWidth={2.2} />
        <span className="hidden lg:inline">{t("walkIn")}</span>
      </Link>
    </>
  );
}
