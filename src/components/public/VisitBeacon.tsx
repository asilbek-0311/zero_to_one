"use client";

import { useEffect } from "react";
import { usePathname } from "@/i18n/navigation";
import { visitSource } from "@/lib/visits/source";

/** Shorter stays (and pages opened by mistake) are not visits. */
const STAY_MS = 3000;

/** Counts a page once someone has looked at it for three seconds. Draws nothing. */
export function VisitBeacon() {
  const pathname = usePathname();

  // Read at once: a search may drop the campaign from the address.
  useEffect(() => void visitSource(), []);

  useEffect(() => {
    if (navigator.webdriver) return; // driven by a script
    let left = STAY_MS;
    let timer = 0;
    let since = 0;
    const send = () => {
      left = 0;
      const body = JSON.stringify({ restaurant: pathname.startsWith("/r/"), source: visitSource() });
      if (!navigator.sendBeacon?.("/api/visits", body)) void fetch("/api/visits", { method: "POST", body, keepalive: true }).catch(() => undefined);
    };
    // Only time with the page on screen counts.
    const update = () => {
      window.clearTimeout(timer);
      if (since) left -= Date.now() - since;
      since = 0;
      if (left <= 0 || document.visibilityState !== "visible") return;
      since = Date.now();
      timer = window.setTimeout(() => {
        since = 0;
        send();
      }, left);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [pathname]);

  return null;
}
