"use client";

import { useAutoRefresh } from "@/components/admin/hooks";

/** Asks the server for new numbers while the page is on screen. */
export function LiveRefresh({ everyMs, children }: { everyMs: number; children: React.ReactNode }) {
  useAutoRefresh(everyMs);
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-ink/40 motion-reduce:hidden" />
        <span className="relative inline-flex size-2.5 rounded-full bg-ink" />
      </span>
      {children}
    </span>
  );
}
