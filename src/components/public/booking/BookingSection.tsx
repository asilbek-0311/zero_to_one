import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { db } from "@/db/client";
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
 * preselected date/party/time from the URL, and live free slots.
 */
export async function BookingSection({ branch, locale, searchParams }: BookingSectionProps) {
  const query = parseDiscoveryParams(await searchParams);
  await connection();
  const now = new Date();
  const settings = settingsOf(branch);
  const today = toLocalDate(now);
  const date = clampDate(query.date, today, settings.maxDaysAhead);
  const party = Math.min(query.party ?? DEFAULT_PARTY, settings.maxPartyOnline);

  const [t, tx, format, slots] = await Promise.all([
    getTranslations("Booking"),
    getTranslations("Taxonomy"),
    getFormatter(),
    loadBranchSlots(db, branch, { date, party, now }),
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
    />
  );
}

export function BookingSectionSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p role="status" className="sr-only">
        {label}
      </p>
      <div className="h-16 animate-pulse rounded-[16px] bg-cream motion-reduce:animate-none" />
      <div className="flex gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="h-[70px] w-[62px] animate-pulse rounded-[16px] bg-cream motion-reduce:animate-none" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-[14px] bg-cream motion-reduce:animate-none" />
        ))}
      </div>
    </div>
  );
}
