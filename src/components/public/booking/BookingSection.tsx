import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
import { getCurrentUser } from "@/lib/auth/session";
import { maskPhone } from "@/lib/bookings/ticket-code";
import { clampDate, upcomingDates } from "@/lib/restaurants/dates";
import { DEFAULT_PARTY, parseDiscoveryParams } from "@/lib/restaurants/params";
import { isKnown, localizePerk, OCCASIONS, pickLocalized, type PublicLocale } from "@/lib/restaurants/presentation";
import type { BranchDetail } from "@/lib/restaurants/queries";
import { loadBranchSlots, settingsOf } from "@/lib/restaurants/slots-loader";
import { localMidnight, TIMEZONE, toLocalDate } from "@/lib/time";
import { BookingWidget } from "./BookingWidget";
import type { DateChoice } from "./types";

interface BookingSectionProps {
  branch: BranchDetail;
  locale: PublicLocale;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Request-time part of the restaurant page: today's date, the guest's
 * preselected date/party/time from the URL, signed-in guest info, and live free slots.
 */
export async function BookingSection({ branch, locale, searchParams }: BookingSectionProps) {
  const query = parseDiscoveryParams(await searchParams);
  await connection();
  const now = new Date();
  const settings = settingsOf(branch);
  const today = toLocalDate(now);
  const date = clampDate(query.date, today, settings.maxDaysAhead);
  const party = Math.min(query.party ?? DEFAULT_PARTY, settings.maxPartyOnline);

  const [t, tx, format, slots, user] = await Promise.all([
    getTranslations("Booking"),
    getTranslations("Taxonomy"),
    getFormatter(),
    loadBranchSlots(db, branch, { date, party, now }),
    getCurrentUser(),
  ]);

  const dates: DateChoice[] = upcomingDates(today, settings.maxDaysAhead + 1).map((value, i) => {
    const instant = localMidnight(value);
    const weekday = format.dateTime(instant, { weekday: "short", timeZone: TIMEZONE });
    const label = format.dateTime(instant, { weekday: "short", day: "numeric", month: "long", timeZone: TIMEZONE });
    return {
      value,
      top: i === 0 ? t("today") : i === 1 ? t("tomorrow") : weekday,
      day: format.dateTime(instant, { day: "numeric", timeZone: TIMEZONE }),
      label: i === 0 ? `${t("today")}, ${label}` : i === 1 ? `${t("tomorrow")}, ${label}` : label,
    };
  });

  const perks = Object.fromEntries(
    Object.entries(branch.perks)
      .filter(([key]) => isKnown(OCCASIONS, key))
      .map(([key, text]) => [key, localizePerk(text, locale)]),
  );

  const address = pickLocalized({ uz: branch.addressUz, ru: branch.addressRu, en: branch.addressEn }, locale) || null;

  return (
    <BookingWidget
      slug={branch.slug}
      restaurantName={branch.name}
      address={address}
      phone={branch.phone}
      lat={branch.lat}
      lng={branch.lng}
      maxParty={settings.maxPartyOnline}
      holdMinutes={settings.holdMinutes}
      cancelCutoffHours={Math.round((settings.cancelCutoffMinutes / 60) * 10) / 10}
      dates={dates}
      initialDate={date}
      initialParty={party}
      initialTime={query.time}
      initialTimes={slots.map((s) => s.time)}
      perks={perks}
      occasions={OCCASIONS.map((key) => ({ key, label: tx(`occasion.${key}`) }))}
      initialUser={
        user
          ? {
              name: user.name,
              hasPhone: Boolean(user.phone),
              maskedPhone: maskPhone(user.phone),
            }
          : null
      }
    />
  );
}

export function BookingSectionSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div className="h-2 rounded-full bg-tile" />
      <div className="h-17 animate-pulse rounded-lg bg-tile" />
      <div className="flex gap-2 overflow-hidden">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-23 w-16 shrink-0 animate-pulse rounded-full bg-tile" />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-full bg-tile" />
        ))}
      </div>
    </div>
  );
}
