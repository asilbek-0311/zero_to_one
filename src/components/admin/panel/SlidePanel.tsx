"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";

interface SlidePanelProps {
  kicker: string;
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** False while the host picks a table on the plan behind the panel. */
  scrim?: boolean;
}

/**
 * Right-hand panel that slides in over the floor only when something is
 * tapped (SPEC 6.3). Escape or the scrim closes it; focus moves into it.
 */
export function SlidePanel({ kicker, title, sub, onClose, children, footer, scrim = true }: SlidePanelProps) {
  const t = useTranslations("Admin.panel");
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      {scrim && (
        <button
          type="button"
          aria-label={t("close")}
          tabIndex={-1}
          onClick={onClose}
          className="admin-fade-in fixed inset-0 z-40 cursor-default bg-ink/25"
        />
      )}
      <aside
        ref={ref}
        tabIndex={-1}
        aria-label={title}
        className="admin-panel-in fixed inset-x-2 top-14 bottom-2 z-50 flex flex-col overflow-hidden rounded-xl bg-surface shadow-float outline-none sm:inset-y-3 sm:right-3 sm:left-auto sm:w-[430px]"
      >
        <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <p className="text-sm text-muted">{kicker}</p>
            <h2 className="type-h2 mt-0.5 truncate">{title}</h2>
            {sub && <div className="mt-1.5 text-[15px] text-muted">{sub}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="flex size-12 shrink-0 items-center justify-center rounded-full bg-tile transition-colors hover:bg-tile-strong"
          >
            <X aria-hidden size={21} strokeWidth={2.4} />
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pt-2 pb-5 sm:px-6">{children}</div>
        {footer && <footer className="flex flex-col gap-2 border-t border-line px-5 pt-4 pb-5 sm:px-6 sm:pb-6">{footer}</footer>}
      </aside>
    </>
  );
}

/** Small fact tile used inside panels. */
export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md bg-tile px-4 py-3">
      <div className="text-[13px] text-muted">{label}</div>
      <div className="mt-0.5 text-xl leading-tight font-extrabold tracking-[-0.02em] tabular">{value}</div>
    </div>
  );
}
