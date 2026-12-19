"use client";

import { TelegramIcon } from "@/components/ui/TelegramIcon";
import { useMiniApp } from "./TelegramWebAppProvider";

interface OpenInTelegramLinkProps {
  /** `https://t.me/<bot>?start=app` (src/lib/telegram/mini-app.ts). */
  href: string;
  label: string;
}

/**
 * The website's way into the Mini App: the bot answers `/start app` with the
 * "Open Joyband" button. Hidden inside the Mini App itself. A round icon on
 * phones, icon plus words from `md` up.
 */
export function OpenInTelegramLink({ href, label }: OpenInTelegramLinkProps) {
  const { status } = useMiniApp();
  if (status !== "off") return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="inline-flex h-13 min-w-13 items-center justify-center gap-2 rounded-full bg-coal px-3.5 text-sm font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-coal-deep active:scale-[0.96] md:px-5"
    >
      <TelegramIcon className="size-5" />
      <span className="hidden md:inline">{label}</span>
    </a>
  );
}
