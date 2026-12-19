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
        className={`group flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4 transition-transform duration-150 active:scale-[0.99] sm:px-7 sm:py-5 ${
          approved ? "bg-lime text-ink" : "bg-surface text-ink"
        }`}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-3">
            <span className="text-3xl leading-none font-extrabold tracking-[-0.04em] tabular sm:text-4xl">{time}</span>
            <span
              className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold sm:text-sm ${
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
          </div>

          <div className="min-w-0">
            <p className="truncate text-base leading-tight font-bold sm:text-lg">{next.branchName}</p>
            <p className="mt-0.5 text-sm font-medium text-ink-2">
              <span className="first-letter:uppercase">{day}</span>, {tc("guests", { count: next.partySize })},{" "}
              <span className="tabular">№ {bookingNumber(next.id)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {extraCount > 0 && (
            <span
              className={`inline-flex min-h-9 items-center rounded-full px-3 text-sm font-semibold ${
                approved ? "bg-surface text-ink" : "bg-tile text-ink-2"
              }`}
            >
              {t("moreCount", { count: extraCount })}
            </span>
          )}
          <span
            className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors ${
              approved ? "bg-coal text-white group-hover:bg-coal-deep" : "bg-coal text-white group-hover:bg-coal-deep"
            }`}
          >
            {t("openTicket")}
            <ArrowRight aria-hidden size={16} strokeWidth={2.4} />
          </span>
        </div>
      </Link>
    </section>
  );
}
