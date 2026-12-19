"use client";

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
      <span className="max-w-48 truncate text-sm font-semibold">{current.restaurantName}</span>
      <span className="max-w-48 truncate text-[11px] text-muted">{current.name}</span>
    </>
  );

  if (!many) {
    return <div className="flex h-11 shrink-0 flex-col justify-center px-2">{label}</div>;
  }

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("switchBranch")}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 items-center gap-2 rounded-md border border-hairline px-3 transition-colors hover:border-hairline-strong hover:bg-ivory"
      >
        <span className="flex flex-col items-start">{label}</span>
        <span aria-hidden className={cx("text-xs text-muted transition-transform", open && "rotate-180")}>
          ▾
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="admin-fade-in fixed top-14 left-14 z-40 flex w-80 max-w-[calc(100vw-24px)] flex-col gap-0.5 rounded-md border border-hairline bg-surface p-2 shadow-[0_12px_32px_rgba(20,33,28,0.16)]"
        >
          {branches.map((b) => (
            <Link
              key={b.id}
              role="menuitem"
              href={`/admin/b/${b.slug}`}
              onClick={() => setOpen(false)}
              aria-current={b.id === current.id ? "true" : undefined}
              className={cx(
                "flex flex-col gap-0.5 rounded-sm px-3 py-2.5 transition-colors hover:bg-ivory",
                b.id === current.id && "bg-sage",
              )}
            >
              <span className="text-sm font-semibold">{b.restaurantName}</span>
              <span className="text-xs text-muted">
                {b.name}
                {b.district ? ` · ${b.district}` : ""}
              </span>
            </Link>
          ))}
          <Link href="/admin" className="mt-1 rounded-sm px-3 py-2 text-xs font-semibold text-green-800 hover:bg-ivory">
            {t("allBranches")}
          </Link>
        </div>
      )}
    </div>
  );
}
