import { Suspense } from "react";
import { Forbidden } from "@/components/admin/auth/Forbidden";
import { FloorScreen } from "@/components/admin/floor/FloorScreen";
import { FloorSkeleton } from "@/components/admin/shell/PageSkeleton";
import { requestNow } from "@/lib/admin/clock";
import { loadBranchAccess } from "@/lib/admin/access";
import { isoDate } from "@/lib/admin/format";
import { parseDateParam } from "@/lib/admin/params";
import { dayRange, floorRules, loadDayBookings, loadLayout, loadOpenRequests, openingWindow } from "@/lib/admin/queries";
import { dayWindow } from "@/lib/admin/timeline";

export const instant = false;

/** `/admin/b/[branchSlug]`: the host's floor screen (SPEC 6.3). */
export default function FloorPage(props: PageProps<"/admin/b/[branchSlug]">) {
  return (
    <Suspense fallback={<FloorSkeleton />}>
      <Floor {...props} />
    </Suspense>
  );
}

async function Floor({ params, searchParams }: PageProps<"/admin/b/[branchSlug]">) {
  const [{ branchSlug }, query] = await Promise.all([params, searchParams]);
  const access = await loadBranchAccess(branchSlug);
  if (!access) return <Forbidden />;

  const now = await requestNow();
  const today = isoDate(now);
  const date = parseDateParam(query.date) ?? today;
  const isToday = date === today;

  const [layout, bookings, requests] = await Promise.all([
    loadLayout(access.branch.id),
    loadDayBookings(access, date, isToday),
    loadOpenRequests(access, new Date(now)),
  ]);

  const range = dayRange(date);
  const window = dayWindow(openingWindow(access, date), bookings, {
    start: range.start.getTime() + 10 * 3_600_000,
    end: range.start.getTime() + 24 * 3_600_000,
  });

  return (
    <FloorScreen
      branch={{ id: access.branch.id, slug: access.branch.slug }}
      date={date}
      today={today}
      serverNow={now}
      window={window}
      zones={layout.zones}
      tables={layout.tables}
      bookings={bookings}
      requests={requests}
      rules={floorRules(access)}
    />
  );
}
