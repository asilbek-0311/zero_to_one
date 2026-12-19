import { ArrowRight, Check } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { bookingNumber } from "@/lib/bookings/ticket-code";
import { listMyBookings, splitBookings } from "@/lib/restaurants/my-bookings";
import { TIMEZONE } from "@/lib/time";

/**
 * Compact active booking pass shown at the top of the home page (both web and
 * Telegram Mini App) whenever the signed-in guest has an upcoming reservation.
 * Renders nothing for signed-out guests or guests without upcoming bookings.
 */
export async function ActiveBookingBanner() {
  await connection();
  const user = await getCurrentUser();
  if (!user) return null;

  const now = new Date();
  const { upcoming } = splitBookings(await listMyBookings(db, user.id, 10), now);
  const active = upcoming.filter((b) => b.status === "requested" || b.status === "confirmed" || b.status === "seated");
  const next = active[0];
  if (!next) return null;

  const [t, tb, tc, format] = await Promise.all([
    getTranslations("Home.activeBooking"),
    getTranslations("Booking.ticket"),
    getTranslations("Common"),
    getFormatter(),
  ]);

  const approved = next.status === "confirmed" || next.status === "seated";
  const badgeLabel =
    next.status === "seated" ? tb("seatedBadge") : next.status === "confirmed" ? tb("approvedBadge") : tb("waitingBadge");
  const time = format.dateTime(next.startsAt, { hour: "2-digit", minute: "2-digit", timeZone: TIMEZONE });
  const day = format.dateTime(next.startsAt, { weekday: "short", day: "numeric", month: "long", timeZone: TIMEZONE });
  const extraCount = active.length - 1;

  return (
    <section aria-label={t("label")} className="mx-auto mb-4 max-w-[1240px] px-3 md:mb-6 md:px-8">
      <Link
        href="/me"
        className={`group flex flex-col gap-3.5 rounded-lg p-4 transition-transform duration-150 active:scale-[0.99] sm:rounded-xl sm:px-6 sm:py-5 md:flex-row md:items-center md:justify-between md:gap-6 ${
          approved ? "bg-lime text-ink" : "bg-surface text-ink"
        }`}
      >
        {/* Status + reservation number row on mobile; inline with content on md+ */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center md:gap-5">
          <div className="flex items-center justify-between gap-2 md:contents">
            <span
              className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap sm:text-sm ${
                approved ? "bg-coal text-white" : "bg-tile text-ink"
              }`}
            >
              {approved ? (
                <Check aria-hidden size={14} strokeWidth={2.8} className="text-lime" />
              ) : (
                <span aria-hidden="true" className="size-2 shrink-0 animate-pulse rounded-full bg-alert-dot" />
              )}
              {badgeLabel}
            </span>

            <div className="flex items-center gap-1.5 md:hidden">
              {extraCount > 0 && (
                <span
                  className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${
                    approved ? "bg-surface text-ink" : "bg-tile text-ink-2"
                  }`}
                >
                  {t("moreCount", { count: extraCount })}
                </span>
              )}
              <span
                className={`inline-flex min-h-8 items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap tabular ${
                  approved ? "bg-surface text-ink" : "bg-tile text-ink-2"
                }`}
              >
                № {bookingNumber(next.id)}
              </span>
            </div>
          </div>

          <div className="flex min-w-0 items-center gap-3.5 md:gap-5">
            <span className="shrink-0 text-3xl leading-none font-extrabold tracking-[-0.04em] tabular sm:text-4xl">
              {time}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-base leading-snug font-bold sm:text-lg">{next.branchName}</p>
              <p className="mt-0.5 truncate text-sm font-medium text-ink-2">
                <span className="first-letter:uppercase">{day}</span>, {tc("guests", { count: next.partySize })}
                <span className="hidden md:inline tabular">, № {bookingNumber(next.id)}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {extraCount > 0 && (
            <span
              className={`hidden min-h-10 items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap md:inline-flex ${
                approved ? "bg-surface text-ink" : "bg-tile text-ink-2"
              }`}
            >
              {t("moreCount", { count: extraCount })}
            </span>
          )}
          <span className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-coal px-5 text-sm font-semibold whitespace-nowrap text-white transition-colors group-hover:bg-coal-deep md:w-auto">
            {t("openTicket")}
            <ArrowRight aria-hidden size={16} strokeWidth={2.4} />
          </span>
        </div>
      </Link>
    </section>
  );
}
