import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { PlatformBookingsView } from "@/components/platform/bookings/PlatformBookingsView";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import {
  listPlatformBookings,
  listPlatformBranchOptions,
  parsePlatformBookingFilters,
  platformBookingStats,
} from "@/lib/platform/booking-queries";

export const instant = false;

/** `/platform/bookings`: central incoming bookings queue across all restaurants. */
export default function PlatformBookingsPage(props: PageProps<"/platform/bookings">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BookingsInbox {...props} />
    </Suspense>
  );
}

async function BookingsInbox({ searchParams }: PageProps<"/platform/bookings">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null;

  const filters = parsePlatformBookingFilters(await searchParams);
  const now = new Date();
  const [locale, rows, stats, branches] = await Promise.all([
    getPlatformLocale(),
    listPlatformBookings(filters, now),
    platformBookingStats(now),
    listPlatformBranchOptions(),
  ]);

  const opsChatConfigured = Boolean(process.env.TELEGRAM_STAFF_CHAT_ID?.trim());

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} activeNav="bookings" pendingBookings={stats.pending} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8">
        <PlatformBookingsView
          locale={locale}
          rows={rows}
          stats={stats}
          branches={branches}
          filters={filters}
          opsChatConfigured={opsChatConfigured}
          now={now.getTime()}
        />
      </main>
    </>
  );
}
