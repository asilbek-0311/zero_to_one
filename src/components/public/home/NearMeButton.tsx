"use client";

import { LoaderCircle, LocateFixed, LocateOff, X } from "lucide-react";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { formatNearCookie, NEAR_COOKIE, NEAR_COOKIE_MAX_AGE } from "@/lib/restaurants/geo";
import { PILL } from "../../ui/styles";

type Status = "idle" | "locating" | "denied";

interface NearMeButtonProps {
  active: boolean;
  basePath: string;
  /** Current filters as a query, without `near`. */
  query: Record<string, string>;
  labels: { nearMe: string; locating: string; denied: string };
}

/**
 * Asks the browser where the guest is, keeps a rounded position in a short
 * cookie (never the URL) and switches the list to "nearest first".
 */
export function NearMeButton({ active, basePath, query, labels }: NearMeButtonProps) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");

  const turnOff = () => router.push({ pathname: basePath, query }, { scroll: false });

  const turnOn = () => {
    if (!("geolocation" in navigator)) {
      setStatus("denied");
      return;
    }
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const value = formatNearCookie({
          lat: coords.latitude,
          lng: coords.longitude,
        });
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${NEAR_COOKIE}=${value}; Max-Age=${NEAR_COOKIE_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
        setStatus("idle");
        router.push({ pathname: basePath, query: { ...query, near: "1" } }, { scroll: false });
      },
      () => setStatus("denied"),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  };

  const Icon = status === "locating" ? LoaderCircle : status === "denied" ? LocateOff : active ? X : LocateFixed;
  const label = status === "locating" ? labels.locating : status === "denied" ? labels.denied : labels.nearMe;
  return (
    <button
      type="button"
      onClick={active ? turnOff : turnOn}
      aria-pressed={active}
      disabled={status === "locating"}
      className={`${PILL.base} ${active ? PILL.on : status === "denied" ? "bg-alert-soft text-alert" : PILL.off} active:scale-[0.97]`}
    >
      <Icon aria-hidden size={18} strokeWidth={2.2} className={status === "locating" ? "animate-spin motion-reduce:animate-none" : ""} />
      <span aria-live="polite">{label}</span>
    </button>
  );
}
