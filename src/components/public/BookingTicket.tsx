"use client";

import { Check, MapPin, Maximize2, Phone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Object3D } from "@/components/art/Object3D";
import { BTN } from "@/components/ui/styles";
import { Link } from "@/i18n/navigation";
import { bookingNumber, directionsLinks } from "@/lib/bookings/ticket-code";

export type TicketStatus = "requested" | "confirmed" | "seated";

export interface BookingTicketProps {
  bookingId: string;
  status: TicketStatus;
  restaurantName: string;
  branchSlug?: string;
  /** Formatted local time, e.g. "19:30". */
  time: string;
  /** Formatted local date, e.g. "Bugun, 19-dekabr". */
  dateLabel: string;
  /** ISO string for relative countdown display. */
  startsAtIso: string;
  guestsLabel: string;
  guestName?: string | null;
  address?: string | null;
  phone?: string | null;
  lat?: number | null;
  lng?: number | null;
  /** Optional headline shown on the top pass (used by DraftDone). */
  headline?: string;
  /** Optional body text under the ticket. */
  subcopy?: string;
  /** Where the card sits: controls the notch cutout colour and stub contrast. */
  surface?: "canvas" | "card";
  /** Actions rendered inside the ticket stub (e.g. Add to calendar, Cancel, My bookings). */
  actions?: ReactNode;
}

/** Client-only countdown pill ("2 soat 15 daq. qoldi") so SSR never mismatches. */
function RelativeCountdown({ startsAtIso, onLime }: { startsAtIso: string; onLime: boolean }) {
  const t = useTranslations("Booking.ticket");
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const update = () => setNowMs(Date.now());
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (nowMs === null) return null;
  const diffMin = Math.round((new Date(startsAtIso).getTime() - nowMs) / 60_000);
  // Only show a countdown when the visit is within the next 24 hours.
  if (diffMin < -30 || diffMin > 24 * 60) return null;

  let text: string;
  if (diffMin <= 5) {
    text = t("startsNow");
  } else if (diffMin < 60) {
    text = t("inMinutes", { minutes: diffMin });
  } else {
    const hours = Math.floor(diffMin / 60);
    const minutes = diffMin % 60;
    text = minutes > 0 ? t("inHoursMinutes", { hours, minutes }) : t("inHours", { hours });
  }

  return (
    <span
      className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold tabular ${
        onLime ? "bg-surface text-ink" : "bg-surface text-ink-2"
      }`}
    >
      {text}
    </span>
  );
}

/**
 * Tactile Joyband reservation pass used both right after booking and for the
 * guest's nearest upcoming reservation on `/me`. Follows docs/DESIGN.md:
 * lime means approved / active, tile means waiting, solid hairline + notches
 * (no dashed borders, no gradients, no monospace, no emoji).
 */
export function BookingTicket({
  bookingId,
  status,
  restaurantName,
  branchSlug,
  time,
  dateLabel,
  startsAtIso,
  guestsLabel,
  guestName,
  address,
  phone,
  lat,
  lng,
  headline,
  subcopy,
  surface = "canvas",
  actions,
}: BookingTicketProps) {
  const t = useTranslations("Booking.ticket");
  const [hostView, setHostView] = useState(false);

  const approved = status === "confirmed" || status === "seated";
  const number = bookingNumber(bookingId);
  const maps = directionsLinks({ lat, lng, address, restaurantName });
  const notchBg = surface === "card" ? "bg-surface" : "bg-canvas";
  const stubBg = surface === "card" ? "bg-tile" : "bg-surface";
  const factBg = surface === "card" ? "bg-surface" : "bg-tile";

  const badgeLabel =
    status === "seated" ? t("seatedBadge") : status === "confirmed" ? t("approvedBadge") : t("waitingBadge");

  return (
    <div className="flex flex-col gap-5">
      <div className="overflow-hidden rounded-xl">
        {/* Top pass */}
        <div
          className={`relative isolate overflow-hidden px-5 pt-5 pb-6 transition-colors duration-300 md:px-7 md:pt-7 md:pb-8 ${
            approved ? "bg-lime text-ink" : "bg-tile text-ink"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold ${
                approved ? "bg-coal text-white" : "bg-surface text-ink"
              }`}
            >
              {approved ? (
                <Check aria-hidden size={16} strokeWidth={2.8} className="text-lime" />
              ) : (
                <span aria-hidden="true" className="size-2.5 shrink-0 animate-pulse rounded-full bg-alert-dot" />
              )}
              {badgeLabel}
            </span>
            <RelativeCountdown startsAtIso={startsAtIso} onLime={approved} />
          </div>

          <div className="mt-5 pr-20 sm:pr-28">
            <p className="text-5xl leading-none font-extrabold tracking-[-0.04em] tabular sm:text-6xl">{time}</p>
            {headline && <h3 className="type-h2 mt-3">{headline}</h3>}
            <p className={`${headline ? "mt-1.5 text-base font-bold" : "type-h2 mt-3"}`}>
              {branchSlug ? (
                <Link href={`/r/${branchSlug}`} className="rounded-sm underline-offset-4 hover:underline">
                  {restaurantName}
                </Link>
              ) : (
                restaurantName
              )}
            </p>
            <p className="mt-1 text-[15px] font-medium text-ink-2 first-letter:uppercase">{dateLabel}</p>
          </div>

          <Object3D
            name={approved ? "table" : "bell"}
            small
            sizes="160px"
            className={`absolute right-3 bottom-3 -z-10 ${approved ? "w-24 sm:w-32" : "w-20 sm:w-26"}`}
          />
        </div>

        {/* Tactile ticket notch divider (solid line, no dashes per DESIGN.md) */}
        <div className={`relative flex h-5 items-center ${stubBg}`} aria-hidden="true">
          <span className={`-ml-2.5 size-5 shrink-0 rounded-full ${notchBg}`} />
          <span className="h-px flex-1 bg-line" />
          <span className={`-mr-2.5 size-5 shrink-0 rounded-full ${notchBg}`} />
        </div>

        {/* Bottom stub */}
        <div className={`flex flex-col gap-5 px-5 pt-2 pb-5 md:px-7 md:pb-7 ${stubBg}`}>
          <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className={`rounded-md px-3.5 py-3 ${factBg}`}>
              <dt className="text-xs font-medium text-muted">{t("guestsLabel")}</dt>
              <dd className="mt-0.5 text-base font-bold">{guestsLabel}</dd>
            </div>
            <div className={`rounded-md px-3.5 py-3 ${factBg}`}>
              <dt className="text-xs font-medium text-muted">{t("numberLabel")}</dt>
              <dd className="mt-0.5 text-base font-bold tabular">№ {number}</dd>
            </div>
            {guestName && (
              <div className={`col-span-2 rounded-md px-3.5 py-3 sm:col-span-1 ${factBg}`}>
                <dt className="text-xs font-medium text-muted">{t("guestLabel")}</dt>
                <dd className="mt-0.5 truncate text-base font-bold">{guestName}</dd>
              </div>
            )}
          </dl>

          {status === "requested" && (
            <p className={`rounded-md px-4 py-3 text-sm leading-relaxed text-ink-2 ${factBg}`}>{t("liveHint")}</p>
          )}

          {(address || maps) && (
            <div className="flex flex-col gap-3 border-t border-line pt-4">
              {address && (
                <div className="flex items-start gap-2.5 text-[15px] text-ink-2">
                  <MapPin aria-hidden size={18} strokeWidth={2.2} className="mt-0.5 shrink-0 text-olive" />
                  <span className="leading-snug font-medium">{address}</span>
                </div>
              )}
              {maps && (
                <div className="flex flex-wrap gap-2" role="group" aria-label={t("directions")}>
                  <a
                    href={maps.yandex}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${surface === "card" ? BTN.white : BTN.soft} min-h-11 px-4 text-sm`}
                  >
                    {t("yandexMaps")}
                  </a>
                  <a
                    href={maps.google}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${surface === "card" ? BTN.white : BTN.soft} min-h-11 px-4 text-sm`}
                  >
                    {t("googleMaps")}
                  </a>
                  {phone && (
                    <a
                      href={`tel:${phone.replace(/[^\d+]/g, "")}`}
                      className={`${surface === "card" ? BTN.white : BTN.soft} min-h-11 px-4 text-sm`}
                    >
                      <Phone aria-hidden size={16} strokeWidth={2.2} /> {t("call")}
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2.5 border-t border-line pt-4">
            {approved && (
              <button
                type="button"
                onClick={() => setHostView(true)}
                className={`${surface === "card" ? BTN.white : BTN.soft} w-full`}
              >
                <Maximize2 aria-hidden size={18} strokeWidth={2.2} /> {t("showToHost")}
              </button>
            )}
            {actions}
          </div>
        </div>
      </div>

      {subcopy && <p className="text-[15px] leading-relaxed text-muted">{subcopy}</p>}

      {/* Fullscreen clean pass for showing at the restaurant door */}
      {hostView && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={restaurantName}
          className="fixed inset-0 z-50 flex items-center justify-center bg-coal/75 p-4"
          onClick={() => setHostView(false)}
        >
          <div
            className="w-full max-w-md animate-rise overflow-hidden rounded-xl bg-lime p-7 text-ink"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-coal px-4 text-sm font-semibold text-white">
                <Check aria-hidden size={16} strokeWidth={2.8} className="text-lime" />
                {badgeLabel}
              </span>
              <button
                type="button"
                onClick={() => setHostView(false)}
                aria-label={t("hideHostView")}
                className="flex size-11 items-center justify-center rounded-full bg-surface text-ink hover:bg-tile"
              >
                <X aria-hidden size={20} strokeWidth={2.4} />
              </button>
            </div>

            <p className="mt-6 text-7xl leading-none font-extrabold tracking-[-0.04em] tabular">{time}</p>
            <p className="type-h1 mt-4">{restaurantName}</p>
            <p className="mt-2 text-lg font-semibold text-ink-2 first-letter:uppercase">{dateLabel}</p>

            <dl className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-surface px-4 py-3.5">
                <dt className="text-xs font-medium text-muted">{t("guestsLabel")}</dt>
                <dd className="mt-1 text-xl font-extrabold">{guestsLabel}</dd>
              </div>
              <div className="rounded-lg bg-surface px-4 py-3.5">
                <dt className="text-xs font-medium text-muted">{t("numberLabel")}</dt>
                <dd className="mt-1 text-xl font-extrabold tabular">№ {number}</dd>
              </div>
              {guestName && (
                <div className="col-span-2 rounded-lg bg-surface px-4 py-3.5">
                  <dt className="text-xs font-medium text-muted">{t("guestLabel")}</dt>
                  <dd className="mt-1 text-xl font-extrabold">{guestName}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
