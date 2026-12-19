import { Phone } from "lucide-react";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
import { Link } from "@/i18n/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { canGuestCancel, listMyBookings, splitBookings, type MyBooking } from "@/lib/restaurants/my-bookings";
import { pickLocalized, type PublicLocale } from "@/lib/restaurants/presentation";
import { openInTelegramHref } from "@/lib/telegram/mini-app";
import { TIMEZONE } from "@/lib/time";
import { Object3D } from "../../art/Object3D";
import { BTN } from "../../ui/styles";
import { AddToCalendarLink } from "../AddToCalendarLink";
import { BookingTicket, type TicketStatus } from "../BookingTicket";
import { CancelBookingButton } from "./CancelBookingButton";
import { LogoutButton } from "./LogoutButton";
import { SignInPanel } from "./SignInPanel";

/** Coal: settled in the guest's favour. Pale: waiting or over. */
const STATUS_STYLE: Partial<Record<MyBooking["status"], string>> = {
  confirmed: "bg-coal text-white",
  seated: "bg-coal text-white",
};

interface CardProps {
  booking: MyBooking;
  now: Date;
  /** The nearest visit is rendered as the full ticket pass. */
  main?: boolean;
  upcoming?: boolean;
}

function isTicketStatus(status: MyBooking["status"]): status is TicketStatus {
  return status === "requested" || status === "confirmed" || status === "seated";
}

async function BookingCard({ booking, now, main = false, upcoming = false }: CardProps) {
  const [t, tc, format, locale] = await Promise.all([getTranslations("Me"), getTranslations("Common"), getFormatter(), getLocale()]);
  const day = format.dateTime(booking.startsAt, { weekday: "long", day: "numeric", month: "long", timeZone: TIMEZONE });
  const time = format.dateTime(booking.startsAt, { hour: "2-digit", minute: "2-digit", timeZone: TIMEZONE });
  const cancel = upcoming ? canGuestCancel(booking, now) : "not_cancellable";
  const guestsLabel = tc("guests", { count: booking.partySize });
  const showCalendar = upcoming && (booking.status === "confirmed" || booking.status === "requested");
  const address = pickLocalized({ uz: booking.addressUz, ru: booking.addressRu, en: booking.addressEn }, locale as PublicLocale) || null;

  if (main && upcoming && isTicketStatus(booking.status)) {
    return (
      <li className="md:col-span-2">
        <BookingTicket
          bookingId={booking.id}
          status={booking.status}
          restaurantName={booking.branchName}
          branchSlug={booking.branchSlug}
          time={time}
          dateLabel={day}
          startsAtIso={booking.startsAt.toISOString()}
          guestsLabel={guestsLabel}
          guestName={booking.guestName}
          address={address}
          phone={booking.branchPhone}
          lat={booking.lat}
          lng={booking.lng}
          surface="canvas"
          actions={
            <>
              {(showCalendar || cancel === "ok") && (
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
                  {showCalendar && (
                    <AddToCalendarLink
                      event={{
                        uid: booking.id,
                        summary: t("calendarTitle", { name: booking.branchName }),
                        location: address,
                        description: [guestsLabel, booking.branchPhone].filter(Boolean).join(", "),
                        startsAt: booking.startsAt.toISOString(),
                        endsAt: booking.endsAt.toISOString(),
                      }}
                      filename={`joyband-${booking.branchSlug}.ics`}
                      label={t("addToCalendar")}
                      className={`${BTN.soft} w-full sm:w-auto`}
                    />
                  )}
                  {cancel === "ok" && <CancelBookingButton bookingId={booking.id} />}
                </div>
              )}
              {cancel === "too_late" && (
                <div className="flex flex-col items-start gap-3">
                  <p className="max-w-md text-[15px] text-muted">{t("cancelTooLate")}</p>
                  {booking.branchPhone && (
                    <a href={`tel:${booking.branchPhone.replace(/[^\d+]/g, "")}`} className={BTN.soft}>
                      <Phone aria-hidden size={18} strokeWidth={2.4} /> {booking.branchPhone}
                    </a>
                  )}
                </div>
              )}
            </>
          }
        />
      </li>
    );
  }

  return (
    <li className={`relative isolate flex flex-col gap-5 overflow-hidden rounded-lg bg-surface p-5 md:p-6 ${upcoming ? "" : "text-ink-2"}`}>
      <div className="flex items-start justify-between gap-4">
        <span
          className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold ${
            STATUS_STYLE[booking.status] ?? "bg-tile text-ink-2"
          }`}
        >
          {t(`status.${booking.status}`)}
        </span>
        <span className="text-2xl leading-none font-extrabold tracking-[-0.03em] tabular">{time}</span>
      </div>

      <div>
        <h3 className="type-h3">
          <Link href={`/r/${booking.branchSlug}`} className="rounded-sm underline-offset-4 hover:underline">
            {booking.branchName}
          </Link>
        </h3>
        <p className="mt-1.5 text-[15px] leading-relaxed font-medium text-muted">
          <time dateTime={booking.startsAt.toISOString()} className="block first-letter:uppercase">
            {day}
          </time>
          {guestsLabel}
        </p>
      </div>

      {(showCalendar || cancel === "ok") && (
        <div className="flex flex-wrap items-start gap-2">
          {showCalendar && (
            <AddToCalendarLink
              event={{
                uid: booking.id,
                summary: t("calendarTitle", { name: booking.branchName }),
                location: address,
                description: [guestsLabel, booking.branchPhone].filter(Boolean).join(", "),
                startsAt: booking.startsAt.toISOString(),
                endsAt: booking.endsAt.toISOString(),
              }}
              filename={`joyband-${booking.branchSlug}.ics`}
              label={t("addToCalendar")}
              className={BTN.soft}
            />
          )}
          {cancel === "ok" && <CancelBookingButton bookingId={booking.id} />}
        </div>
      )}
      {cancel === "too_late" && (
        <div className="flex flex-col items-start gap-3">
          <p className="max-w-md text-[15px] text-muted">{t("cancelTooLate")}</p>
          {booking.branchPhone && (
            <a href={`tel:${booking.branchPhone.replace(/[^\d+]/g, "")}`} className={BTN.soft}>
              <Phone aria-hidden size={18} strokeWidth={2.4} /> {booking.branchPhone}
            </a>
          )}
        </div>
      )}
    </li>
  );
}

/** Session-dependent part of /me. Renders per request inside <Suspense>. */
export async function MyBookings() {
  // Session lookup compares against the current time: wait for the real request.
  await connection();
  const user = await getCurrentUser();
  if (!user) return <SignInPanel appHref={openInTelegramHref()} />;

  const t = await getTranslations("Me");
  const now = new Date();
  const { upcoming, past } = splitBookings(await listMyBookings(db, user.id), now);

  return (
    <div className="flex flex-col gap-12 md:gap-16">
      <div className="-mt-4 flex flex-wrap items-center justify-between gap-4">
        <p className="text-lg text-muted">{t("hello", { name: user.name })}</p>
        <LogoutButton />
      </div>

      <section aria-labelledby="upcoming-title" className="flex flex-col gap-5">
        <h2 id="upcoming-title" className="type-h2">
          {t("upcoming")}
        </h2>
        {upcoming.length === 0 ? (
          <div className="flex flex-col items-center gap-6 rounded-xl bg-surface px-6 py-10 text-center md:flex-row md:justify-between md:px-12 md:text-left">
            <Object3D name="armchair" eager sizes="220px" className="w-40 md:order-2 md:w-52" />
            <div className="flex flex-col items-center gap-5 md:items-start">
              <p className="type-h2">{t("empty")}</p>
              <Link href="/" className={BTN.accent}>
                {t("emptyCta")}
              </Link>
            </div>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {upcoming.map((b, i) => (
              <BookingCard key={b.id} booking={b} now={now} main={i === 0} upcoming />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="past-title" className="flex flex-col gap-5">
        <h2 id="past-title" className="type-h2">
          {t("past")}
        </h2>
        {past.length === 0 ? (
          <p className="text-base text-muted">{t("noPast")}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {past.map((b) => (
              <BookingCard key={b.id} booking={b} now={now} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
