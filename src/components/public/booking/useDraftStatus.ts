"use client";

import { useEffect, useRef, useState } from "react";

export type DraftPhase = "waiting" | "requested" | "confirmed" | "expired" | "failed";

const DRAFT_POLL_MS = 3000;
const APPROVAL_POLL_MS = 5000;

/** Map a booking status from the status route to what the guest sees. */
export function phaseFor(status: string): DraftPhase {
  switch (status) {
    case "pending":
      return "waiting";
    case "requested":
      return "requested";
    case "confirmed":
    case "seated":
      return "confirmed";
    case "declined":
    case "cancelled":
    case "no_show":
      return "failed";
    default:
      return "expired";
  }
}

/**
 * Poll /api/bookings/:id/status until the draft is finalized (waiting -> requested/confirmed/expired/failed).
 * Polls right away when the tab becomes visible again (the guest comes back from Telegram).
 */
export function useDraftStatus(bookingId: string | null): DraftPhase {
  const [phase, setPhase] = useState<DraftPhase>("waiting");
  const settled = useRef(false);

  useEffect(() => {
    if (!bookingId) return;
    settled.current = false;
    let inFlight = false;
    const controller = new AbortController();

    async function poll() {
      if (settled.current || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/bookings/${bookingId}/status`, { cache: "no-store", signal: controller.signal });
        const next = res.status === 404 ? "expired" : res.ok ? phaseFor(((await res.json()) as { status: string }).status) : null;
        if (next) {
          setPhase(next);
          if (next !== "waiting") settled.current = true;
        }
      } catch {
        // Network blips: try again on the next tick.
      } finally {
        inFlight = false;
      }
    }

    const timer = window.setInterval(poll, DRAFT_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    void poll();
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [bookingId]);

  return bookingId ? phase : "waiting";
}

export type LiveTicketStatus = "requested" | "confirmed" | "failed";

/**
 * Keep watching a `requested` booking until the restaurant approves (`confirmed`)
 * or declines (`failed`) it, so the ticket flips to lime in real time.
 */
export function useLiveApproval(
  bookingId: string,
  initial: "requested" | "confirmed",
  onApproved?: () => void,
): LiveTicketStatus {
  const [override, setOverride] = useState<{ bookingId: string; status: LiveTicketStatus } | null>(null);
  const status: LiveTicketStatus = override?.bookingId === bookingId ? override.status : initial;
  const onApprovedRef = useRef(onApproved);

  useEffect(() => {
    onApprovedRef.current = onApproved;
  }, [onApproved]);

  useEffect(() => {
    if (status !== "requested") return;
    let stopped = false;
    let inFlight = false;
    const controller = new AbortController();

    async function poll() {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch(`/api/bookings/${bookingId}/status`, { cache: "no-store", signal: controller.signal });
        if (!res.ok) return;
        const body = (await res.json()) as { status: string };
        const next = phaseFor(body.status);
        if (next === "confirmed") {
          stopped = true;
          setOverride({ bookingId, status: "confirmed" });
          onApprovedRef.current?.();
        } else if (next === "failed") {
          stopped = true;
          setOverride({ bookingId, status: "failed" });
        }
      } catch {
        // Ignore transient network blips; next poll will catch up.
      } finally {
        inFlight = false;
      }
    }

    const timer = window.setInterval(poll, APPROVAL_POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [bookingId, status]);

  return status;
}

/** Seconds left until `expiresAt`, ticking every second. */
export function useCountdown(expiresAt: string | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  if (!expiresAt) return 0;
  return Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000));
}

export function formatMmSs(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
