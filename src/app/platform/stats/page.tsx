import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { cx } from "@/components/admin/ui/styles";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { DayBars } from "@/components/platform/stats/DayBars";
import { LiveRefresh } from "@/components/platform/stats/LiveRefresh";
import { Facts, Journey } from "@/components/platform/stats/StatsFigures";
import { db } from "@/db/client";
import { formatDate, type DateStyle } from "@/lib/admin/dates";
import { bookingNumber } from "@/lib/bookings/ticket-code";
import { daysAgo } from "@/lib/listings/stats";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTranslator, type PlatformTranslator } from "@/lib/platform/i18n";
import { platformStats } from "@/lib/platform/stats";
import { localMidnight, TIMEZONE, toLocalTime } from "@/lib/time";

export const instant = false;

/** Days counted back from today, today included; null is everything. */
const PERIODS = { today: 0, week: 6, month: 29, all: null } as const;
type Period = keyof typeof PERIODS;

const REFRESH_MS = 5000;

const SOURCE_NAMES: Record<string, string> = {
  instagram: "Instagram", telegram: "Telegram", facebook: "Facebook", google: "Google", yandex: "Yandex", github: "GitHub",
};

const CARD = "flex min-w-0 flex-col gap-3 rounded-lg bg-surface py-6";
const H2 = "px-6 text-[17px] font-bold tracking-[-0.02em]";
const TH = "px-3 py-2 text-left text-[13px] font-medium text-muted first:pl-6 last:pr-6";
const TD = "px-3 py-3 first:pl-6 last:pr-6";

/** `/platform/stats`: live numbers to show partners and juries. Nothing here can be edited. */
export default function StatsPage(props: PageProps<"/platform/stats">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Stats {...props} />
    </Suspense>
  );
}

function answerTime(minutes: number | null, t: PlatformTranslator): string {
  if (minutes === null) return "0";
  if (minutes < 1) return t("stats.lessThanMinute");
  return minutes < 90 ? t("stats.minutes", { n: Math.round(minutes) }) : t("stats.hours", { n: Math.round(minutes / 60) });
}

async function Stats({ searchParams }: PageProps<"/platform/stats">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null; // the root layout shows sign-in or 403
  await connection();
  const now = new Date();
  const asked = (await searchParams).period;
  const period: Period = typeof asked === "string" && Object.hasOwn(PERIODS, asked) ? (asked as Period) : "all";
  const back = PERIODS[period];
  const [locale, stats] = await Promise.all([getPlatformLocale(), platformStats(db, back === null ? null : daysAgo(back, now), now)]);
  const t = platformTranslator(locale);

  const n = (value: number) => value.toLocaleString("ru-RU");
  const date = (day: string, style: DateStyle) => formatDate(localMidnight(day), style, locale);
  const sourceName = (source: string | null) => (source === null ? t("stats.direct") : (SOURCE_NAMES[source] ?? source));
  const bars = (key: "visitors" | "bookings") =>
    stats.days.map((d) => ({
      day: d.day,
      value: d[key],
      short: date(d.day, "dayMonthShort"),
      label: t("stats.barLabel", { date: date(d.day, "dayMonth"), n: d[key] }),
    }));
  const seconds = new Intl.DateTimeFormat("ru-RU", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now);

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} activeNav="stats" />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 md:px-8">
        <header className="mb-2 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex flex-col gap-2.5">
            <h1 className="type-h1">{t("stats.title")}</h1>
            <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[15px] text-muted">
              <LiveRefresh everyMs={REFRESH_MS}>{t("stats.live")}</LiveRefresh>
              <time dateTime={now.toISOString()} className="font-semibold text-ink tabular-nums">
                {t("stats.asOf", { date: formatDate(now, "dayMonth", locale), time: seconds })}
              </time>
              <span>{t("stats.catalog", { n: stats.catalog.restaurants })}</span>
            </p>
          </div>
          <nav aria-label={t("interest.period")} className="flex flex-wrap rounded-full bg-surface p-1">
            {(Object.keys(PERIODS) as Period[]).map((p) => (
              <Link
                key={p}
                href={{ pathname: "/platform/stats", query: { period: p } }}
                aria-current={p === period ? "true" : undefined}
                className={cx("flex h-11 items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap transition-colors sm:px-4", p === period ? "bg-coal text-white" : "text-ink-2 hover:bg-tile")}
              >
                {t(`interest.${p}`)}
              </Link>
            ))}
          </nav>
        </header>

        <Journey
          title={t("stats.journey")}
          steps={[
            { key: "visitors", value: n(stats.visitors), label: t("stats.visitors") },
            { key: "opened", value: n(stats.openedRestaurant), label: t("stats.opened") },
            { key: "bookings", value: n(stats.bookings), label: t("stats.bookings"), main: true },
            { key: "confirmed", value: n(stats.confirmed), label: t("stats.confirmed") },
            { key: "came", value: n(stats.came), label: t("stats.came") },
          ]}
        />
        <Facts
          facts={[
            { key: "now", value: n(stats.onlineNow), label: t("stats.onlineNow") },
            { key: "pages", value: n(stats.pages), label: t("stats.pages") },
            { key: "guests", value: n(stats.guests), label: t("stats.guests") },
            { key: "seats", value: n(stats.seats), label: t("stats.seats") },
            { key: "answer", value: answerTime(stats.answerMinutes, t), label: stats.answerMinutes === null ? t("stats.answerNone") : t("stats.answer") },
          ]}
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <DayBars title={t("stats.visitorsByDay")} bars={bars("visitors")} />
          <DayBars title={t("stats.bookingsByDay")} bars={bars("bookings")} />
        </div>

        <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <section aria-labelledby="sources-title" className={CARD}>
            <h2 id="sources-title" className={H2}>
              {t("stats.sourcesTitle")}
            </h2>
            {stats.sources.length === 0 ? (
              <p className="px-6 text-[15px] leading-relaxed text-muted">{t("stats.sourcesEmpty")}</p>
            ) : (
              <table className="w-full border-collapse text-[15px]">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>{t("stats.colSource")}</th>
                    <th scope="col" className={`${TH} text-right`}>{t("stats.colVisitors")}</th>
                    <th scope="col" className={`${TH} text-right`}>{t("stats.colBookings")}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.sources.map((s) => (
                    <tr key={s.source ?? ""} className="border-t border-line">
                      <th scope="row" className={`${TD} max-w-36 truncate text-left font-semibold`}>{sourceName(s.source)}</th>
                      <td className={`${TD} text-right tabular-nums`}>{n(s.visitors)}</td>
                      <td className={`${TD} text-right tabular-nums`}>{n(s.bookings)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="recent-title" className={CARD}>
            <h2 id="recent-title" className={H2}>
              {t("stats.recentTitle")}
            </h2>
            {stats.recent.length === 0 ? (
              <div className="flex flex-col gap-1 px-6">
                <p className="font-semibold">{t("stats.recentEmpty")}</p>
                <p className="text-[15px] leading-relaxed text-muted">{t("stats.recentEmptyHint")}</p>
              </div>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-[15px]">
                  <thead>
                    <tr>
                      {(["colNumber", "colWhen", "colPlace", "colParty", "colSource", "colStatus"] as const).map((key) => (
                        <th key={key} scope="col" className={TH}>{t(`stats.${key}`)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recent.map((b) => (
                      <tr key={b.id} className="border-t border-line">
                        <td className={`${TD} font-semibold tabular-nums`}>{bookingNumber(b.id)}</td>
                        <td className={`${TD} whitespace-nowrap tabular-nums`}>{`${formatDate(b.createdAt, "dayMonthShort", locale)}, ${toLocalTime(b.createdAt)}`}</td>
                        <td className={`${TD} font-semibold`}>{b.restaurant}</td>
                        <td className={`${TD} tabular-nums`}>{b.partySize}</td>
                        <td className={TD}>{sourceName(b.source)}</td>
                        <td className={`${TD} whitespace-nowrap`}>{t(`bookings.status.${b.status}`)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <section aria-labelledby="how-title" className="flex flex-col gap-3 px-1 pt-3">
          <h2 id="how-title" className="text-[17px] font-bold tracking-[-0.02em]">
            {t("stats.howTitle")}
          </h2>
          <ul className="grid gap-x-10 gap-y-2.5 text-[15px] leading-relaxed text-ink-2 lg:grid-cols-2">
            <li>{t("stats.how1")}</li>
            <li>{t("stats.how2", stats.excluded)}</li>
            <li>
              {t("stats.how3")} {stats.visitsSince && t("stats.how3Since", { date: date(stats.visitsSince, "dayMonth") })}
            </li>
            <li>{t("stats.how4")}</li>
          </ul>
        </section>
      </main>
    </>
  );
}
