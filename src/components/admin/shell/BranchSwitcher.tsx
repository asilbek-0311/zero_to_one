"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { BranchSummary } from "@/lib/admin/types";
import { cx } from "../ui/styles";

interface Props {
  current: { id: string; name: string; restaurantName: string };
  branches: BranchSummary[];
}

export function BranchSwitcher({ current, branches }: Props) {
  const t = useTranslations("Admin.shell");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const many = branches.length > 1;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const label = (
    <>
      <span className="max-w-full truncate text-sm leading-tight font-bold">{current.restaurantName}</span>
      <span className="max-w-full truncate text-xs leading-tight text-muted">{current.name}</span>
    </>
  );

  if (!many) {
    return <div className="flex h-12 min-w-0 flex-col justify-center px-1">{label}</div>;
  }

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("switchBranch")}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 max-w-full items-center gap-2 rounded-md bg-surface pr-3 pl-4 transition-colors hover:bg-tile-strong"
      >
        <span className="flex min-w-0 flex-col items-start md:max-w-44">{label}</span>
        <ChevronDown aria-hidden size={18} strokeWidth={2.4} className={cx("shrink-0 text-muted transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div
          role="menu"
          className="admin-fade-in fixed top-20 left-3 z-40 flex w-84 max-w-[calc(100vw-24px)] flex-col gap-1 rounded-lg bg-surface p-2 shadow-float md:left-18"
        >
          {branches.map((b) => (
            <Link
              key={b.id}
              role="menuitem"
              href={`/admin/b/${b.slug}`}
              onClick={() => setOpen(false)}
              aria-current={b.id === current.id ? "true" : undefined}
              className={cx(
                "flex flex-col gap-0.5 rounded-md px-4 py-3 transition-colors",
                b.id === current.id ? "bg-orchid-soft" : "hover:bg-tile",
              )}
            >
              <span className="text-[15px] font-semibold">{b.restaurantName}</span>
              <span className="text-sm text-muted">{b.name}</span>
            </Link>
          ))}
          <Link href="/admin" className="rounded-md px-4 py-3 text-sm font-semibold text-violet hover:bg-tile">
            {t("allBranches")}
          </Link>
        </div>
      )}
    </div>
  );
}
