"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import type { PlatformErrorCode, PlatformResult } from "@/lib/platform/types";
import { cx } from "@/components/admin/ui/styles";

interface ToastMessage {
  id: number;
  text: string;
  tone: "info" | "error";
}

interface ToastApi {
  show: (text: string) => void;
  error: (code: PlatformErrorCode) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const VISIBLE_MS = 5_000;

export function PlatformToastProvider({ children }: { children: ReactNode }) {
  const t = useTranslations("Platform.errors");
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const show = useCallback((text: string) => setToast({ id: Date.now(), text, tone: "info" }), []);
  const error = useCallback(
    (code: PlatformErrorCode) => setToast({ id: Date.now(), text: t(code), tone: "error" }),
    [t],
  );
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

function useToast(): ToastApi {
  const api = use(ToastContext);
  if (!api) throw new Error("useToast must be used inside <PlatformToastProvider>");
  return api;
}

interface RunOptions<T> {
  success?: string;
  onDone?: (data: T | undefined) => void;
}

/** Run a platform Server Action: toast the outcome, refresh server components, report success. */
export function usePlatformAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T = undefined,>(action: () => Promise<PlatformResult<T>>, options: RunOptions<T> = {}) => {
      startTransition(async () => {
        let outcome: PlatformResult<T>;
        try {
          outcome = await action();
        } catch {
          outcome = { ok: false, error: "unknown" };
        }
        if (!outcome.ok) {
          toast.error(outcome.error);
          return;
        }
        if (options.success) toast.show(options.success);
        options.onDone?.(outcome.data);
        router.refresh();
      });
    },
    [router, toast],
  );

  return { run, pending };
}
