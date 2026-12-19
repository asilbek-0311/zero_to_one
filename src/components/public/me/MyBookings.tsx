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
import type { ObjectName } from "../../art/objects";
import { BTN } from "../../ui/styles";
import { AddToCalendarLink } from "../AddToCalendarLink";
import { CancelBookingButton } from "./CancelBookingButton";
import { LogoutButton } from "./LogoutButton";
import { SignInPanel } from "./SignInPanel";

/** Coal: settled in the guest's favour. Pale: waiting or over. */
const STATUS_STYLE: Partial<Record<MyBooking["status"], string>> = {
  confirmed: "bg-coal text-white",
  seated: "bg-coal text-white",
};

/** What the picture on the nearest booking says. */
const STATUS_OBJECT: Partial<Record<MyBooking["status"], ObjectName>> = {
  pending: "phone",
  requested: "bell",
};

interface CardProps {
  booking: MyBooking;
  now: Date;
  /** The nearest visit is the one lime card on the page. */
  main?: boolean;
  upcoming?: boolean;
}

async function BookingCard({ booking, now, main = false, upcoming = false }: CardProps) {
  const [t, tc, format, locale] = await Promise.all([getTranslations("Me"), getTranslations("Common"), getFormatter(), getLocale()]);
  const day = format.dateTime(booking.startsAt, { weekday: "long", day: "numeric", month: "long", timeZone: TIMEZONE });
  const time = format.dateTime(booking.startsAt, { hour: "2-digit", minute: "2-digit", timeZone: TIMEZONE });
  const cancel = upcoming ? canGuestCancel(booking, now) : "not_cancellable";
  const soft = main ? "text-ink-2" : "text-muted";
  const detail = [tc("guests", { count: booking.partySize }), booking.tableLabel ? t("table", { label: booking.tableLabel }) : null].filter(Boolean).join(", ");
  const showCalendar = upcoming && (booking.status === "confirmed" || booking.status === "requested");
  const address = pickLocalized({ uz: booking.addressUz, ru: booking.addressRu, en: booking.addressEn }, locale as PublicLocale) || null;

  return (
    <li
      className={`relative isolate flex flex-col gap-5 overflow-hidden ${
        main ? "rounded-xl bg-lime p-6 md:col-span-2 md:p-10" : `rounded-lg bg-surface p-5 md:p-6 ${upcoming ? "" : "text-ink-2"}`
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <span
          className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold ${
            STATUS_STYLE[booking.status] ?? (main ? "bg-surface text-ink" : "bg-tile text-ink-2")
          }`}
        >
          {t(`status.${booking.status}`)}
        </span>
        {!main && <span className="text-2xl leading-none font-extrabold tracking-[-0.03em] tabular">{time}</span>}
      </div>

      <div className={main ? "max-w-[34rem]" : ""}>
        {main && <p className="mb-3 text-6xl leading-none font-extrabold tracking-[-0.04em] tabular md:text-7xl">{time}</p>}
        <h3 className={main ? "type-h2" : "type-h3"}>
          <Link href={`/r/${booking.branchSlug}`} className="rounded-sm underline-offset-4 hover:underline">
            {booking.branchName}
          </Link>
        </h3>
        <p className={`mt-1.5 text-[15px] leading-relaxed font-medium ${soft}`}>
          <time dateTime={booking.startsAt.toISOString()} className="block first-letter:uppercase">
            {day}
          </time>
          {detail}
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
                description: [detail, booking.branchPhone].filter(Boolean).join(", "),
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
              }}
              filename={`joyband-${booking.branchSlug}.ics`}
              label={t("addToCalendar")}
              className={main ? BTN.white : BTN.soft}
            />
          )}
          {cancel === "ok" && <CancelBookingButton bookingId={booking.id} onLime={main} />}
        </div>
      )}
      {cancel === "too_late" && (
        <div className="flex flex-col items-start gap-3">
          <p className={`max-w-md text-[15px] ${soft}`}>{t("cancelTooLate")}</p>
          {booking.branchPhone && (
            <a href={`tel:${booking.branchPhone.replace(/[^\d+]/g, "")}`} className={main ? BTN.white : BTN.soft}>
              <Phone aria-hidden size={18} strokeWidth={2.4} /> {booking.branchPhone}
            </a>
          )}
        </div>
      )}

      {main && (
        <Object3D
          name={STATUS_OBJECT[booking.status] ?? "table"}
          eager
          sizes="(min-width: 768px) 380px, 190px"
          className={`absolute top-16 right-4 -z-10 md:top-auto md:right-10 md:bottom-10 ${STATUS_OBJECT[booking.status] ? "w-24 md:w-56" : "w-30 md:w-96"}`}
        />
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
