import { cacheLife } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { parsePeriod, PERIODS, StatsView, type Period } from "@/components/platform/stats/StatsView";
import { LogoMark, Wordmark } from "@/components/ui/Logo";
import { db } from "@/db/client";
import { ADMIN_LOCALES, resolveAdminLocale, type AdminLocale } from "@/lib/admin/locales";
import { daysAgo } from "@/lib/listings/stats";
import { platformStats, type PlatformStats } from "@/lib/platform/stats";

/** The page asks again this often; the numbers themselves are cached for 15 s. */
const REFRESH_MS = 30_000;

const LANG_LABEL: Record<AdminLocale, string> = { uz: "Oʻzbekcha", ru: "Русский" };

/**
 * Public numbers, shared by everyone who opens the page: one database read per
 * period every 15 seconds, however many people watch. Booking ids are dropped
 * here so they never reach the browser (the 4-digit door number comes from them).
 */
async function publicStats(period: Period): Promise<{ now: string; stats: PlatformStats }> {
  "use cache";
  cacheLife({ stale: 15, revalidate: 15, expire: 60 });
  const now = new Date();
  const back = PERIODS[period];
  const stats = await platformStats(db, back === null ? null : daysAgo(back, now), now);
  return { now: now.toISOString(), stats: { ...stats, recent: stats.recent.map((b, i) => ({ ...b, id: `recent-${i}` })) } };
}

/** `/stats`: the live numbers of `/platform/stats`, open to anyone with the link. */
export default function PublicStatsPage(props: PageProps<"/stats">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PublicStats {...props} />
    </Suspense>
  );
}

async function PublicStats({ searchParams }: PageProps<"/stats">) {
  const raw = await searchParams;
  const period = parsePeriod(raw.period);
  const locale = resolveAdminLocale(typeof raw.lang === "string" ? raw.lang : null);
  const { now, stats } = await publicStats(period);
  const query = (p: Period, lang: AdminLocale) => ({ ...(p === "all" ? {} : { period: p }), ...(lang === "uz" ? {} : { lang }) });

  return (
    <div lang={locale} className="contents">
      <header className="bg-coal text-white">
        <div className="mx-auto flex min-h-18 w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 md:px-8">
          <Link href={locale === "ru" ? "/ru" : "/uz"} className="flex items-center gap-3 rounded-md focus-visible:outline-lime">
            <LogoMark inverted className="size-12" />
            <Wordmark className="h-5.5" />
          </Link>
          <nav aria-label="Til / Язык" className="flex items-center gap-1 rounded-full bg-coal-hi p-1">
            {ADMIN_LOCALES.map((l) => (
              <Link
                key={l}
                href={{ pathname: "/stats", query: query(period, l) }}
                hrefLang={l}
                aria-current={l === locale ? "true" : undefined}
                className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-sm font-semibold transition-colors focus-visible:outline-lime ${
                  l === locale ? "bg-surface text-ink" : "text-white/80 hover:text-white"
                }`}
              >
                {LANG_LABEL[l]}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <StatsView
        stats={stats}
        now={new Date(now)}
        locale={locale}
        period={period}
        periodHref={(p) => ({ pathname: "/stats", query: query(p, locale) })}
        refreshMs={REFRESH_MS}
        showBookingNumbers={false}
      />
    </div>
  );
}
