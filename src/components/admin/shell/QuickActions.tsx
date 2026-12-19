"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BUTTON, cx } from "../ui/styles";

/** "+ Booking" and "+ Walk-in" open the floor screen's panel through `?panel=`. */
export function QuickActions({ base }: { base: string }) {
  const t = useTranslations("Admin.floor");
  const pathname = usePathname();
  const search = useSearchParams();
  // Keep the date the host is looking at when the floor is already open.
  const date = pathname === base ? search.get("date") : null;
  const href = (panel: string) => `${base}?${new URLSearchParams({ ...(date ? { date } : {}), panel })}`;

  return (
    <>
      <Link href={href("new")} scroll={false} className={cx(BUTTON.outline, "whitespace-nowrap")}>
        + {t("newBooking")}
      </Link>
      <Link
        href={href("walkin")}
        scroll={false}
        className={cx(BUTTON.primary, "min-h-11 px-4 text-sm whitespace-nowrap")}
      >
        + {t("walkIn")}
      </Link>
    </>
  );
}
