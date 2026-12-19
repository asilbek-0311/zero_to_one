"use client";

import { Check, Copy, ExternalLink, RefreshCw, Send, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Chip } from "@/components/admin/ui/Chip";
import { BUTTON, INPUT, NOTE, SEGMENT, cx } from "@/components/admin/ui/styles";
import {
  createPlatformGroupConnectLinkAction,
  disconnectPlatformBranchGroupAction,
  sendPlatformGroupTestAction,
  setBranchBookingViaAction,
} from "@/lib/platform/actions/branches";
import type { CreatedInvite } from "@/lib/platform/types";
import { usePlatformAction } from "../ui/PlatformToast";

interface Props {
  branchId: string;
  staffChatId: number | null;
  staffChatTitle: string | null;
  bookingVia: "restaurant" | "joyband";
  botConfigured: boolean;
  opsChatConfigured: boolean;
}

/** Platform-admin control for a branch's Telegram group link and handling mode. */
export function TelegramGroupCard({
  branchId,
  staffChatId,
  staffChatTitle,
  bookingVia,
  botConfigured,
  opsChatConfigured,
}: Props) {
  const t = useTranslations("Platform.branch.telegramGroup");
  const router = useRouter();
  const { run, pending } = usePlatformAction();
  const [refreshing, startRefresh] = useTransition();
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [copied, setCopied] = useState(false);
  const [armedDisconnect, setArmedDisconnect] = useState(false);

  const connected = staffChatId !== null;

  async function copyLink() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.url);
      setCopied(true);
    } catch {
      // Clipboard unavailable: input is already selectable.
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Status bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-tile px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Chip tone={connected ? "success" : opsChatConfigured ? "neutral" : "warning"}>
            {connected ? t("connected") : opsChatConfigured ? t("joybandOnly") : t("notConnected")}
          </Chip>
          {connected ? (
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              {staffChatTitle && <span className="text-[15px] font-semibold text-ink">{staffChatTitle}</span>}
              <span className="text-sm text-muted tabular">{staffChatId}</span>
            </div>
          ) : (
            <span className="text-sm text-ink-2">
              {opsChatConfigured ? t("joybandOnlyHint") : t("notConnectedHint")}
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={() => startRefresh(() => router.refresh())}
          className={BUTTON.white}
        >
          <RefreshCw aria-hidden size={16} strokeWidth={2.2} className={refreshing ? "animate-spin" : ""} />
          {t("refresh")}
        </button>
      </div>

      {/* Routing explanation */}
      {connected && opsChatConfigured && (
        <p className={NOTE.info}>{t("dualRoutingNote")}</p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={pending || !botConfigured}
          onClick={() => {
            setArmedDisconnect(false);
            setCopied(false);
            run(() => createPlatformGroupConnectLinkAction({ branchId }), {
              success: t("linkReady"),
              onDone: (d) => setCreated(d ?? null),
            });
          }}
          className={connected ? BUTTON.secondary : BUTTON.primary}
        >
          {connected ? t("changeGroup") : t("connect")}
        </button>

        {connected && (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setArmedDisconnect(false);
                run(() => sendPlatformGroupTestAction({ branchId }), { success: t("testSent") });
              }}
              className={BUTTON.secondary}
            >
              <Send aria-hidden size={16} strokeWidth={2.2} />
              {t("sendTest")}
            </button>

            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!armedDisconnect) {
                  setArmedDisconnect(true);
                  return;
                }
                run(() => disconnectPlatformBranchGroupAction({ branchId }), {
                  success: t("disconnected"),
                  onDone: () => {
                    setArmedDisconnect(false);
                    setCreated(null);
                  },
                });
              }}
              className={armedDisconnect ? BUTTON.armed : BUTTON.danger}
            >
              <Unplug aria-hidden size={16} strokeWidth={2.2} />
              {armedDisconnect ? t("confirmDisconnect") : t("disconnect")}
            </button>

            {armedDisconnect && (
              <button type="button" onClick={() => setArmedDisconnect(false)} className={BUTTON.ghost}>
                {t("cancel")}
              </button>
            )}
          </>
        )}
      </div>

      {!botConfigured && <p className={NOTE.info}>{t("botMissing")}</p>}

      {created && (
        <div className="flex flex-col gap-3 rounded-md bg-lime-soft p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">{t("stepsTitle")}</p>
            <button type="button" onClick={() => setCreated(null)} className={BUTTON.ghost}>
              {t("close")}
            </button>
          </div>
          <p className="text-sm leading-relaxed text-ink-2">{t("stepsBody")}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <a
              href={created.url}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(BUTTON.primary, "bg-telegram text-white hover:bg-telegram-hover")}
            >
              {t("openTelegram")}
              <ExternalLink aria-hidden size={16} strokeWidth={2.3} />
            </a>
            <button type="button" onClick={() => void copyLink()} className={BUTTON.white}>
              {copied ? <Check aria-hidden size={16} strokeWidth={2.4} /> : <Copy aria-hidden size={16} strokeWidth={2.2} />}
              {copied ? t("copied") : t("copy")}
            </button>
          </div>
          <input
            type="text"
            readOnly
            value={created.url}
            onFocus={(e) => e.currentTarget.select()}
            aria-label={t("linkLabel")}
            className={cx(INPUT, "bg-surface text-sm text-ink-2")}
          />
        </div>
      )}

      {/* Handling mode toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-semibold text-ink">{t("modeTitle")}</p>
          <p className="text-sm text-muted">
            {bookingVia === "restaurant" ? t("modeRestaurantHint") : t("modeJoybandHint")}
          </p>
        </div>
        <div className={cx(SEGMENT.track, "w-full max-w-xs")} role="group" aria-label={t("modeTitle")}>
          {(["restaurant", "joyband"] as const).map((mode) => {
            const active = bookingVia === mode;
            return (
              <button
                key={mode}
                type="button"
                disabled={pending || active}
                aria-pressed={active}
                onClick={() =>
                  run(() => setBranchBookingViaAction({ branchId, bookingVia: mode }), {
                    success: t("modeSaved"),
                  })
                }
                className={cx(SEGMENT.item, "flex-1 px-3", active ? SEGMENT.on : SEGMENT.off)}
              >
                {t(`mode.${mode}`)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
