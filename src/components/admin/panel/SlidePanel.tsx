"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";

interface SlidePanelProps {
  kicker: string;
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Right-hand panel that slides in over the floor only when something is
 * tapped (SPEC 6.3). Escape or the scrim closes it; focus moves into it.
 */
export function SlidePanel({ kicker, title, sub, onClose, children, footer }: SlidePanelProps) {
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
      <button
        type="button"
        aria-label={t("close")}
        tabIndex={-1}
        onClick={onClose}
        className="admin-fade-in absolute inset-0 z-20 cursor-default bg-ink/[0.06]"
      />
      <aside
        ref={ref}
        tabIndex={-1}
        aria-label={title}
        className="admin-panel-in absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l border-hairline bg-surface shadow-[-12px_0_32px_rgba(20,33,28,0.10)] outline-none sm:w-[400px]"
      >
        <header className="flex items-start justify-between gap-3 border-b border-hairline px-5 pt-5 pb-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">{kicker}</p>
            <h2 className="mt-0.5 truncate text-2xl font-bold">{title}</h2>
            {sub && <div className="mt-1 text-sm text-muted">{sub}</div>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="flex size-11 shrink-0 items-center justify-center rounded-md border border-hairline text-xl transition-colors hover:bg-ivory"
          >
            ×
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-col gap-2 border-t border-hairline px-5 pt-3 pb-5">{footer}</footer>}
      </aside>
    </>
  );
}

/** Small fact tile used inside panels. */
export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md bg-ivory px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-lg font-bold tabular">{value}</div>
    </div>
  );
}
