"use client";

import { useTranslations } from "next-intl";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { ActionErrorCode } from "@/lib/admin/types";
import { ToastBar } from "./ToastBar";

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
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] md:bottom-6 flex justify-center px-4">
        {toast && <ToastBar key={toast.id} text={toast.text} tone={toast.tone} onClose={() => setToast(null)} />}
      </div>
    </ToastContext>
  );
}
