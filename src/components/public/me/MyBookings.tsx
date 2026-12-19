import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { canGuestCancel, listMyBookings, splitBookings, type MyBooking } from "@/lib/restaurants/my-bookings";
import { pickLocalized, type PublicLocale } from "@/lib/restaurants/presentation";
import { TIMEZONE } from "@/lib/time";
import { AddToCalendarLink } from "../AddToCalendarLink";
import { ToneArt } from "../ToneArt";
import { CancelBookingButton } from "./CancelBookingButton";
import { LogoutButton } from "./LogoutButton";
import { SignInPanel } from "./SignInPanel";

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-warning-soft text-warning",
  requested: "bg-warning-soft text-warning",
  confirmed: "bg-success-soft text-success",
  seated: "bg-success-soft text-success",
  clearing: "bg-clearing-soft text-clearing",
  completed: "bg-cream text-muted",
  declined: "bg-alert-soft text-alert",
  cancelled: "bg-alert-soft text-alert",
  no_show: "bg-alert-soft text-alert",
  expired: "bg-cream text-muted",
};

async function BookingCard({ booking, now, upcoming }: { booking: MyBooking; now: Date; upcoming: boolean }) {
  const [t, tc, format, locale] = await Promise.all([
    getTranslations("Me"),
    getTranslations("Common"),
    getFormatter(),
    getLocale(),
  ]);
  const when = format.dateTime(booking.startsAt, {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIMEZONE,
  });
  const cancel = upcoming ? canGuestCancel(booking, now) : "not_cancellable";
  const detail = [tc("guests", { count: booking.partySize }), booking.tableLabel ? t("table", { label: booking.tableLabel }) : null]
    .filter(Boolean)
    .join(" · ");
  const showCalendar = upcoming && (booking.status === "confirmed" || booking.status === "requested");
  const address =
    pickLocalized(
      { uz: booking.addressUz, ru: booking.addressRu, en: booking.addressEn },
      locale as PublicLocale,
    ) || null;
  const calendarDescription = [detail, booking.branchPhone].filter(Boolean).join(" · ");

  return (
    <li className="overflow-hidden rounded-[22px] border border-hairline bg-surface">
      <ToneArt toneKey={booking.restaurantSlug} name={booking.branchName} initialClassName="text-[90px]" className="px-5 py-4">
        <div className="relative flex items-center justify-between gap-3">
          <Link
            href={`/r/${booking.branchSlug}`}
            className="font-display text-2xl leading-tight font-semibold text-ivory underline-offset-4 hover:underline"
          >
            {booking.branchName}
          </Link>
          <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${STATUS_STYLE[booking.status] ?? "bg-cream text-muted"}`}>
            {t(`status.${booking.status}`)}
          </span>
        </div>
      </ToneArt>
      <div className="flex flex-col gap-3 px-5 py-4">
        <div>
          <p className="text-[15px] font-semibold first-letter:uppercase">
            <time dateTime={booking.startsAt.toISOString()}>{when}</time>
          </p>
          <p className="text-sm text-muted">{detail}</p>
        </div>
        {(showCalendar || cancel === "ok") && (
          <div className="flex flex-wrap items-center gap-2">
            {showCalendar && (
              <AddToCalendarLink
                event={{
                  uid: booking.id,
                  summary: t("calendarTitle", { name: booking.branchName }),
                  location: address,
                  description: calendarDescription,
                  startsAt: booking.startsAt,
                  endsAt: booking.endsAt,
                }}
                filename={`joyband-${booking.branchSlug}.ics`}
                label={t("addToCalendar")}
              />
            )}
            {cancel === "ok" && <CancelBookingButton bookingId={booking.id} />}
          </div>
        )}
        {cancel === "too_late" && (
          <p className="text-sm text-muted">
            {t("cancelTooLate")}
            {booking.branchPhone && (
              <>
                {" "}
                <a href={`tel:${booking.branchPhone.replace(/[^\d+]/g, "")}`} className="font-semibold text-green-800 underline-offset-4 hover:underline">
                  {booking.branchPhone}
                </a>
              </>
            )}
          </p>
        )}
      </div>
    </li>
  );
}

/** Session-dependent part of /me. Renders per request inside <Suspense>. */
export async function MyBookings() {
  // Session lookup compares against the current time: wait for the real request.
  await connection();
  const user = await getCurrentUser();
  if (!user) return <SignInPanel />;

  const t = await getTranslations("Me");
  const now = new Date();
  const { upcoming, past } = splitBookings(await listMyBookings(db, user.id), now);

  return (
    <div className="flex flex-col gap-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg text-muted">{t("hello", { name: user.name })}</p>
        <LogoutButton />
      </div>

      <section aria-labelledby="upcoming-title" className="flex flex-col gap-4">
        <h2 id="upcoming-title" className="font-display text-3xl leading-none font-semibold text-green-950">
          {t("upcoming")}
        </h2>
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-start gap-4 rounded-[22px] border border-dashed border-hairline bg-cream/60 px-6 py-8">
            <p className="text-[15px] text-muted">{t("empty")}</p>
            <Link
              href="/"
              className="flex h-11 items-center rounded-[12px] bg-green-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-green-950"
            >
              {t("emptyCta")}
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {upcoming.map((b) => (
              <BookingCard key={b.id} booking={b} now={now} upcoming />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="past-title" className="flex flex-col gap-4">
        <h2 id="past-title" className="font-display text-3xl leading-none font-semibold text-green-950">
          {t("past")}
        </h2>
        {past.length === 0 ? (
          <p className="text-[15px] text-muted">{t("noPast")}</p>
        ) : (
          <ul className="grid gap-4 opacity-90 md:grid-cols-2 lg:grid-cols-3">
            {past.map((b) => (
              <BookingCard key={b.id} booking={b} now={now} upcoming={false} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
