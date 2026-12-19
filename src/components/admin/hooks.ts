"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** The current time, ticking every `everyMs`. Starts from the server's clock to avoid hydration drift. */
export function useNow(initial: number, everyMs = 30_000): number {
  const [now, setNow] = useState(initial);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/**
 * Re-render the server components every `everyMs` while the tab is visible,
 * so other hosts' changes and new online requests show up (SPEC 6.3 live updates).
 */
export function useAutoRefresh(everyMs = 20_000, paused = false): void {
  const router = useRouter();
  useEffect(() => {
    if (paused) return;
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const id = window.setInterval(tick, everyMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, everyMs, paused]);
}
