"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import type { ActionResult } from "@/lib/admin/types";
import { useToast } from "./ui/Toast";

/**
 * Run a Server Action, show a toast with the outcome, refresh the server
 * components and report success to the caller.
 */
export function useActionRunner() {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();

  const run = useCallback(
    <T = undefined,>(action: () => Promise<ActionResult<T>>, options: { success?: string; onDone?: (data: T | undefined) => void } = {}) => {
      startTransition(async () => {
        let result: ActionResult<T>;
        try {
          result = await action();
        } catch {
          result = { ok: false, error: "unknown" };
        }
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        if (options.success) toast.show(options.success);
        options.onDone?.(result.data);
        router.refresh();
      });
    },
    [router, toast],
  );

  return { run, pending };
}
