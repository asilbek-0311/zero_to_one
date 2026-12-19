"use client";

import { useTranslations } from "next-intl";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ActionErrorCode } from "@/lib/admin/types";
import { cx } from "./styles";

interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "error";
}

interface ToastApi {
  show: (text: string) => void;
  error: (code: ActionErrorCode) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = use(ToastContext);
  if (!api) throw new Error("useToast must be used inside <ToastProvider>");
  return api;
}

const VISIBLE_MS = 5_000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("Admin.errors");
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const show = useCallback((text: string) => setToast({ id: Date.now(), text, tone: "info" }), []);
  const error = useCallback((code: ActionErrorCode) => setToast({ id: Date.now(), text: t(code), tone: "error" }), [t]);
  const api = useMemo(() => ({ show, error }), [show, error]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), VISIBLE_MS);
    return () => window.clearTimeout(id);
  }, [toast]);

  return (
    <ToastContext value={api}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
        {toast && (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cx(
              "admin-toast-in pointer-events-auto flex max-w-xl items-center gap-4 rounded-md border bg-surface py-2.5 pr-2.5 pl-4 text-sm font-medium shadow-[0_8px_24px_rgba(20,33,28,0.14)]",
              toast.tone === "error" ? "border-alert/40 text-alert" : "border-hairline text-ink",
            )}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="h-9 rounded-sm bg-cream px-3 text-xs font-semibold text-ink hover:bg-hairline"
            >
              OK
            </button>
          </div>
        )}
      </div>
    </ToastContext>
  );
}
