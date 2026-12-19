import { Suspense } from "react";
import { Forbidden } from "@/components/admin/auth/Forbidden";
import { BookingsView } from "@/components/admin/bookings/BookingsView";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { requestNow } from "@/lib/admin/clock";
import { loadBranchAccess } from "@/lib/admin/access";
import { isoDate } from "@/lib/admin/format";
import { parseDateParam, parseQueryParam, parseStatusParam } from "@/lib/admin/params";
import { floorRules, loadBookingsList, loadDayBookings, loadLayout } from "@/lib/admin/queries";

export const instant = false;

/** `/admin/b/[branchSlug]/bookings`: bookings by day with status and name/phone filters. */
export default function BookingsPage(props: PageProps<"/admin/b/[branchSlug]/bookings">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Bookings {...props} />
    </Suspense>
  );
}

async function Bookings({ params, searchParams }: PageProps<"/admin/b/[branchSlug]/bookings">) {
  const [{ branchSlug }, query] = await Promise.all([params, searchParams]);
  const access = await loadBranchAccess(branchSlug);
  if (!access) return <Forbidden />;

  const now = await requestNow();
  const today = isoDate(now);
  const filters = {
    date: parseDateParam(query.date) ?? today,
    status: parseStatusParam(query.status),
    q: parseQueryParam(query.q),
  };

  const [rows, day, layout] = await Promise.all([
    loadBookingsList(access, filters),
    loadDayBookings(access, filters.date, filters.date === today),
    loadLayout(access.branch.id),
  ]);

  return (
    <BookingsView
      branchId={access.branch.id}
      filters={filters}
      today={today}
      serverNow={now}
      rows={rows}
      dayBookings={day}
      tables={layout.tables}
      rules={floorRules(access)}
    />
  );
}
