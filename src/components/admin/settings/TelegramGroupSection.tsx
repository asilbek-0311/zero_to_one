"use client";

import { Check, Copy, ExternalLink, RefreshCw, Send, Unplug } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  createBranchGroupConnectLink,
  disconnectBranchGroup,
  sendBranchGroupTestAlert,
} from "@/lib/admin/actions/settings";
import { Chip } from "../ui/Chip";
import { BUTTON, INPUT, NOTE, cx } from "../ui/styles";
import { useToast } from "../ui/Toast";
import { useActionRunner } from "../useActionRunner";
import { Section } from "./Section";

interface Props {
  branchId: string;
  staffChatId: number | null;
  staffChatTitle: string | null;
  botConfigured: boolean;
}

/** 1-click Telegram group connection for restaurant managers & owners. */
export function TelegramGroupSection({ branchId, staffChatId, staffChatTitle, botConfigured }: Props) {
  const t = useTranslations("Admin.settings.telegramGroup");
  const router = useRouter();
  const toast = useToast();
  const { run, pending } = useActionRunner();
  const [refreshing, startRefresh] = useTransition();
  const [connectUrl, setConnectUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [armedDisconnect, setArmedDisconnect] = useState(false);

  const connected = staffChatId !== null;

  function generateLink() {
    setArmedDisconnect(false);
    run(() => createBranchGroupConnectLink({ branchId }), {
      success: t("linkReady"),
      onDone: (data) => {
        if (data?.url) {
          setConnectUrl(data.url);
          setCopied(false);
        }
      },
    });
  }

  async function copyLink() {
    if (!connectUrl) return;
    try {
      await navigator.clipboard.writeText(connectUrl);
      setCopied(true);
      toast.show(t("copied"));
    } catch {
      // Clipboard unavailable: the read-only input can be copied manually.
    }
  }

  function handleDisconnect() {
    if (!armedDisconnect) {
      setArmedDisconnect(true);
      return;
    }
    run(() => disconnectBranchGroup({ branchId }), {
      success: t("disconnected"),
      onDone: () => {
        setArmedDisconnect(false);
        setConnectUrl(null);
      },
    });
  }

  return (
    <Section id="telegram-group" title={t("title")} hint={t("hint")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-tile px-4 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <Chip tone={connected ? "success" : "warning"}>
              {connected ? t("connected") : t("notConnected")}
            </Chip>
            {connected ? (
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                {staffChatTitle && <span className="text-[15px] font-semibold text-ink">{staffChatTitle}</span>}
                <span className="text-sm text-muted tabular">{staffChatId}</span>
              </div>
            ) : (
              <span className="text-sm text-ink-2">{t("notConnectedHint")}</span>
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

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={pending || !botConfigured}
            onClick={generateLink}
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
                  run(() => sendBranchGroupTestAlert({ branchId }), {
                    success: t("testSent"),
                  });
                }}
                className={BUTTON.secondary}
              >
                <Send aria-hidden size={16} strokeWidth={2.2} />
                {t("sendTest")}
              </button>

              <button
                type="button"
                disabled={pending}
                onClick={handleDisconnect}
                className={armedDisconnect ? BUTTON.armed : BUTTON.danger}
              >
                <Unplug aria-hidden size={16} strokeWidth={2.2} />
                {armedDisconnect ? t("confirmDisconnect") : t("disconnect")}
              </button>

              {armedDisconnect && (
                <button
                  type="button"
                  onClick={() => setArmedDisconnect(false)}
                  className={BUTTON.ghost}
                >
                  {t("cancel")}
                </button>
              )}
            </>
          )}
        </div>

        {!botConfigured && <p className={NOTE.info}>{t("botMissing")}</p>}

        {connectUrl && (
          <div className="flex flex-col gap-3 rounded-md bg-lime-soft p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-ink">{t("stepsTitle")}</p>
              <button type="button" onClick={() => setConnectUrl(null)} className={BUTTON.ghost}>
                {t("close")}
              </button>
            </div>
            <p className="text-sm leading-relaxed text-ink-2">{t("stepsBody")}</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <a
                href={connectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cx(
                  BUTTON.primary,
                  "bg-telegram text-white hover:bg-telegram-hover",
                )}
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
              value={connectUrl}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={t("linkLabel")}
              className={cx(INPUT, "bg-surface text-sm text-ink-2")}
            />
          </div>
        )}
      </div>
    </Section>
  );
}
