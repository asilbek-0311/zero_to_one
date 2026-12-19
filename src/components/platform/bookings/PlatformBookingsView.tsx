"use client";

import { CalendarCheck, Check, ExternalLink, Phone, RotateCw, Search, UserCheck, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useNow } from "@/components/admin/hooks";
import { Chip } from "@/components/admin/ui/Chip";
import type { ChipTone } from "@/components/admin/ui/styles";
import { ToastBar } from "@/components/admin/ui/ToastBar";
import { formatDateTime } from "@/components/platform/ui/format";
import { BTN, FIELD } from "@/components/ui/styles";
import type { AdminLocale } from "@/lib/admin/locales";
import type { BookingStatus } from "@/db/schema/enums";
import { bookingNumber } from "@/lib/bookings/ticket-code";
import { platformTransitionBookingAction } from "@/lib/platform/actions/bookings";
import { canMarkArrival } from "@/lib/platform/booking-filters";
import type {
  PlatformBookingFilters,
  PlatformBookingFilterStatus,
  PlatformBookingRow,
  PlatformBookingStats,
  PlatformBranchOption,
} from "@/lib/platform/booking-filters";

interface Props {
  locale: AdminLocale;
  rows: PlatformBookingRow[];
  stats: PlatformBookingStats;
  branches: PlatformBranchOption[];
  filters: PlatformBookingFilters;
  opsChatConfigured: boolean;
  /** Server clock at render, ms. */
  now: number;
}

const STATUS_TONE: Record<BookingStatus, ChipTone> = {
  pending: "quiet",
  requested: "warning",
  confirmed: "success",
  seated: "success",
  clearing: "clearing",
  completed: "quiet",
  declined: "alert",
  cancelled: "quiet",
  no_show: "alert",
  expired: "quiet",
};

/** What the team sees after each action. */
const DONE = {
  confirmed: "confirmSuccess",
  declined: "declineSuccess",
  cancelled: "cancelSuccess",
  seated: "cameSuccess",
  no_show: "noShowSuccess",
} as const;

const AUTO_REFRESH_MS = 20_000;
const TOAST_MS = 5_000;

export function PlatformBookingsView({ locale, rows, stats, branches, filters, opsChatConfigured, now: renderedAt }: Props) {
  const now = useNow(renderedAt);
  const t = useTranslations("Platform.bookings");
  const tx = useTranslations("Taxonomy");
  const te = useTranslations("Platform.errors");
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const [toast, setToast] = useState<{ id: number; tone: "info" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Gently refresh the operator queue while the tab is visible.
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(tick, AUTO_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [router]);

  function buildHref(next: Partial<PlatformBookingFilters>): string {
    const merged: PlatformBookingFilters = { ...filters, ...next };
    const sp = new URLSearchParams();
    if (merged.status && merged.status !== "all") sp.set("status", merged.status);
    if (merged.branchId) sp.set("branch", merged.branchId);
    if (merged.q) sp.set("q", merged.q);
    const qs = sp.toString();
    return qs ? `/platform/bookings?${qs}` : "/platform/bookings";
  }

  async function act(bookingId: string, to: keyof typeof DONE) {
    setBusyId(bookingId);
    try {
      const res = await platformTransitionBookingAction({ bookingId, to });
      if (res.ok) {
        setToast({ id: Date.now(), tone: "info", text: t(DONE[to]) });
      } else if (res.error === "already_handled") {
        setToast({ id: Date.now(), tone: "error", text: t("alreadyHandled") });
      } else {
        setToast({ id: Date.now(), tone: "error", text: te(res.error) });
      }
      router.refresh();
    } finally {
      setBusyId(null);
    }
  }

  const tabs: { key: PlatformBookingFilterStatus; label: string; badge?: number }[] = [
    { key: "all", label: t("filterAll") },
    { key: "requested", label: t("filterPending"), badge: stats.pending },
    { key: "confirmed", label: t("filterConfirmed") },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        {toast && <ToastBar key={toast.id} text={toast.text} tone={toast.tone} onClose={() => setToast(null)} />}
      </div>

      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="type-h1">{t("title")}</h1>
            <p className="mt-1.5 max-w-2xl text-[15px] text-muted">{t("subtitle")}</p>
          </div>
          <button
            type="button"
            onClick={() => startRefresh(() => router.refresh())}
            disabled={refreshing}
            className={BTN.white}
          >
            <RotateCw aria-hidden size={17} strokeWidth={2.2} className={refreshing ? "animate-spin" : ""} />
            {t("refresh")}
          </button>
        </div>

        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className={`rounded-lg px-5 py-4 ${stats.pending > 0 ? "bg-lime text-ink" : "bg-surface text-ink"}`}>
            <dt className="text-sm font-medium text-ink-2">{t("pending")}</dt>
            <dd className="mt-1 text-3xl font-extrabold tracking-[-0.03em] tabular">{stats.pending}</dd>
          </div>
          <div className="rounded-lg bg-surface px-5 py-4">
            <dt className="text-sm font-medium text-muted">{t("confirmedToday")}</dt>
            <dd className="mt-1 text-3xl font-extrabold tracking-[-0.03em] tabular">{stats.confirmedToday}</dd>
          </div>
          <div className="rounded-lg bg-surface px-5 py-4">
            <dt className="text-sm font-medium text-muted">{t("upcomingTotal")}</dt>
            <dd className="mt-1 text-3xl font-extrabold tracking-[-0.03em] tabular">{stats.upcomingTotal}</dd>
          </div>
        </dl>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {tabs.map((tab) => {
            const active = filters.status === tab.key;
            return (
              <Link
                key={tab.key}
                href={buildHref({ status: tab.key })}
                className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[15px] font-semibold transition-colors ${
                  active ? "bg-coal text-white" : "bg-tile text-ink hover:bg-tile-strong"
                }`}
              >
                {tab.label}
                {typeof tab.badge === "number" && tab.badge > 0 && (
                  <span
                    className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-extrabold tabular ${
                      active ? "bg-lime text-ink" : "bg-coal text-white"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        <form action="/platform/bookings" method="get" className="grid gap-2.5 sm:grid-cols-[1fr_240px_auto]">
          {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
          <div className="relative">
            <Search aria-hidden size={18} strokeWidth={2.2} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input
              name="q"
              defaultValue={filters.q ?? ""}
              placeholder={t("searchPlaceholder")}
              className={`${FIELD} pl-11`}
            />
          </div>
          <select name="branch" defaultValue={filters.branchId ?? ""} className={FIELD}>
            <option value="">{t("allBranches")}</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.restaurantName === b.name ? b.name : `${b.restaurantName} (${b.name})`}
              </option>
            ))}
          </select>
          <button type="submit" className={BTN.primary}>
            {t("refresh")}
          </button>
        </form>
      </div>

      {/* Queue */}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-surface px-6 py-14 text-center">
          <CalendarCheck aria-hidden size={36} strokeWidth={1.8} className="text-muted" />
          <p className="type-h3">{filters.status === "requested" ? t("emptyPending") : t("emptyAll")}</p>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const isPending = row.status === "requested";
            const isConfirmed = row.status === "confirmed";
            const busy = busyId === row.id;
            const venue =
              row.branchName && row.branchName !== row.restaurantName
                ? `${row.restaurantName}, ${row.branchName}`
                : row.restaurantName;

            return (
              <li
                key={row.id}
                className={`flex flex-col gap-4 rounded-xl p-5 sm:p-6 ${
                  isPending ? "bg-surface ring-2 ring-coal/15" : "bg-surface"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Chip tone={STATUS_TONE[row.status]} className="gap-2">
                      {isPending && <span aria-hidden className="size-2 animate-pulse rounded-full bg-alert-dot" />}
                      {t(`status.${row.status}`)}
                    </Chip>
                    <span className="rounded-full bg-tile px-3 py-1 text-sm font-bold tabular">
                      № {bookingNumber(row.id)}
                    </span>
                    {row.hasStaffChat ? (
                      <Chip tone="neutral">{row.staffChatTitle ?? t("groupConnected")}</Chip>
                    ) : opsChatConfigured ? (
                      <Chip tone="quiet">{t("joybandGroup")}</Chip>
                    ) : (
                      <Chip tone="warning">{t("noStaffChat")}</Chip>
                    )}
                    {row.handledVia && (
                      <Chip tone="quiet">{t(`handledVia.${row.handledVia}`)}</Chip>
                    )}
                  </div>
                  <p className="text-lg font-extrabold tracking-[-0.02em] tabular">
                    {formatDateTime(new Date(row.startsAt).getTime(), locale)}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="type-h3">
                        <Link
                          href={`/platform/r/${row.restaurantId}/b/${row.branchId}`}
                          className="underline-offset-4 hover:underline"
                        >
                          {venue}
                        </Link>
                      </h2>
                      <span className="text-[15px] font-semibold text-ink-2">
                        {t("guests", { count: row.partySize })}
                      </span>
                      {row.tableLabel && row.bookingVia === "restaurant" && (
                        <span className="text-sm text-muted">{t("tableLabel", { label: row.tableLabel })}</span>
                      )}
                      {row.branchPhone && (
                        <a
                          href={`tel:${row.branchPhone.replace(/[^\d+]/g, "")}`}
                          className="inline-flex items-center gap-1 rounded-full bg-tile px-3 py-1 text-xs font-semibold text-ink hover:bg-tile-strong tabular"
                        >
                          <Phone aria-hidden size={13} strokeWidth={2.2} />
                          {row.branchPhone}
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px]">
                      {row.guestName && <span className="font-semibold text-ink">{row.guestName}</span>}
                      {row.guestPhone && (
                        <a
                          href={`tel:${row.guestPhone.replace(/[^\d+]/g, "")}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-olive underline-offset-4 hover:underline tabular"
                        >
                          <Phone aria-hidden size={15} strokeWidth={2.2} />
                          {row.guestPhone}
                        </a>
                      )}
                    </div>

                    {(row.occasion || row.note) && (
                      <div className="mt-1 flex flex-wrap gap-2 text-sm text-ink-2">
                        {row.occasion && (
                          <span className="rounded-md bg-tile px-3 py-1.5 font-medium">
                            {t("occasionLabel")}: {tx.has(`occasion.${row.occasion}`) ? tx(`occasion.${row.occasion}`) : row.occasion}
                          </span>
                        )}
                        {row.note && (
                          <span className="rounded-md bg-tile px-3 py-1.5">
                            {t("noteLabel")}: {row.note}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPending && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void act(row.id, "confirmed")}
                          className={`${BTN.primary} min-h-12 px-5`}
                        >
                          <Check aria-hidden size={18} strokeWidth={2.6} />
                          {busy ? t("confirming") : t("confirm")}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void act(row.id, "declined")}
                          className={`${BTN.soft} min-h-12 px-4`}
                        >
                          <X aria-hidden size={18} strokeWidth={2.4} />
                          {t("decline")}
                        </button>
                      </>
                    )}
                    {canMarkArrival(row, now) && (
                      <>
                        <button type="button" disabled={busy} onClick={() => void act(row.id, "seated")} className={`${BTN.primary} min-h-12 px-5`}>
                          <UserCheck aria-hidden size={18} strokeWidth={2.4} />
                          {t("came")}
                        </button>
                        <button type="button" disabled={busy} onClick={() => void act(row.id, "no_show")} className={`${BTN.soft} min-h-12 px-4`}>
                          {t("noShow")}
                        </button>
                      </>
                    )}
                    {isConfirmed && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void act(row.id, "cancelled")}
                        className={`${BTN.soft} min-h-11 px-4 text-sm`}
                      >
                        {t("cancel")}
                      </button>
                    )}
                    <Link
                      href={`/admin/b/${row.branchSlug}/bookings`}
                      className={`${BTN.soft} min-h-11 px-4 text-sm`}
                    >
                      {t("openAdmin")}
                      <ExternalLink aria-hidden size={15} strokeWidth={2.2} />
                    </Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
