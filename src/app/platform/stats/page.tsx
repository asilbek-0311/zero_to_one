import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { parsePeriod, PERIODS, StatsView } from "@/components/platform/stats/StatsView";
import { db } from "@/db/client";
import { daysAgo } from "@/lib/listings/stats";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformStats } from "@/lib/platform/stats";

export const instant = false;

const REFRESH_MS = 5000;

/** `/platform/stats`: live numbers to show partners and juries. A public copy lives at `/stats`. */
export default function StatsPage(props: PageProps<"/platform/stats">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Stats {...props} />
    </Suspense>
  );
}

async function Stats({ searchParams }: PageProps<"/platform/stats">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null; // the root layout shows sign-in or 403
  await connection();
  const now = new Date();
  const period = parsePeriod((await searchParams).period);
  const back = PERIODS[period];
  const [locale, stats] = await Promise.all([getPlatformLocale(), platformStats(db, back === null ? null : daysAgo(back, now), now)]);

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} activeNav="stats" />
      <StatsView
        stats={stats}
        now={now}
        locale={locale}
        period={period}
        periodHref={(p) => ({ pathname: "/platform/stats", query: { period: p } })}
        refreshMs={REFRESH_MS}
        showBookingNumbers
      />
    </>
  );
}
