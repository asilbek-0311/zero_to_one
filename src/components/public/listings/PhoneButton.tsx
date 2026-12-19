"use client";

import { Check, Copy, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Notice } from "@/components/ui/Notice";

type State = { kind: "hidden" } | { kind: "loading" } | { kind: "shown"; phone: string } | { kind: "error"; busy: boolean };

const SOURCE_KEY = "jb_from";

/** Where this visit came from (`?from=instagram` or `utm_source`), remembered while they browse. */
function visitSource(): string | null {
  const params = new URLSearchParams(window.location.search);
  const here = params.get("from") ?? params.get("utm_source");
  try {
    if (here) window.sessionStorage.setItem(SOURCE_KEY, here.slice(0, 32));
    return here ?? window.sessionStorage.getItem(SOURCE_KEY);
  } catch {
    return here; // storage can be blocked
  }
}

/** "+998901234567" -> "+998 90 123 45 67" */
const pretty = (phone: string) => phone.replace(/^(\+998)(\d\d)(\d{3})(\d\d)(\d\d)$/, "$1 $2 $3 $4 $5");

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false; // the number is on screen and can be selected by hand
  }
}

/**
 * Shows the phone on request, then offers Call and Copy. Each step is counted
 * on the server (src/lib/listings/track.ts): showing the number and counting
 * it are one request. Copy and Call are sent so they survive leaving the page.
 */
export function PhoneButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("Listings");
  const [state, setState] = useState<State>({ kind: "hidden" });
  const [copied, setCopied] = useState(false);
  const call = useRef<HTMLAnchorElement>(null);
  const url = `/api/listings/${id}`;

  // Remember the campaign from the first page, before a search drops it from the address.
  useEffect(() => void visitSource(), []);
  // The button was replaced by the number: keep the keyboard where it was.
  useEffect(() => {
    if (state.kind === "shown") call.current?.focus({ preventScroll: true });
  }, [state.kind]);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function reveal() {
    setState({ kind: "loading" });
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reveal", source: visitSource() }),
      });
      if (!response.ok) return setState({ kind: "error", busy: response.status === 429 });
      const { phone } = (await response.json()) as { phone: string };
      setState({ kind: "shown", phone });
    } catch {
      setState({ kind: "error", busy: false });
    }
  }

  function count(action: "copy" | "call") {
    const body = JSON.stringify({ action, source: visitSource() });
    if (!navigator.sendBeacon?.(url, body)) void fetch(url, { method: "POST", body, keepalive: true }).catch(() => undefined);
  }

  if (state.kind === "shown") {
    const half = "flex min-h-12 items-center justify-center gap-2 rounded-full px-3 text-[15px] font-semibold transition-colors duration-150";
    return (
      <div className="flex animate-rise flex-col gap-2.5">
        <p onCopy={() => count("copy")} className="text-center text-[22px] leading-none font-extrabold tracking-[-0.02em] select-all tabular">
          {pretty(state.phone)}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <a ref={call} href={`tel:${state.phone}`} onClick={() => count("call")} aria-label={`${t("call")}: ${name}`} className={`${half} bg-lime text-ink hover:bg-lime-hi`}>
            <Phone aria-hidden size={18} strokeWidth={2.2} />
            {t("call")}
          </a>
          <button
            type="button"
            onClick={async () => {
              count("copy");
              setCopied(await copyText(state.phone));
            }}
            className={`${half} bg-tile text-ink hover:bg-tile-strong`}
          >
            {copied ? <Check aria-hidden size={18} strokeWidth={2.4} /> : <Copy aria-hidden size={18} strokeWidth={2.2} />}
            <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {state.kind === "error" && <Notice role="alert">{state.busy ? t("busy") : t("error")}</Notice>}
      <button
        type="button"
        onClick={reveal}
        disabled={state.kind === "loading"}
        aria-label={t("showPhoneOf", { name })}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-coal px-5 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-coal-deep disabled:opacity-60"
      >
        <Phone aria-hidden size={18} strokeWidth={2.2} />
        {state.kind === "loading" ? t("loading") : t("showPhone")}
      </button>
    </div>
  );
}
