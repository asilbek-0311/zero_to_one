import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { cx } from "@/components/admin/ui/styles";
import { Object3D } from "@/components/art/Object3D";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { db } from "@/db/client";
import { findListing } from "@/lib/listings/data";
import { daysAgo, listingStats } from "@/lib/listings/stats";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTranslator } from "@/lib/platform/i18n";

export const instant = false;

/** Days counted back from today, today included; null is everything. */
const PERIODS = { today: 0, week: 6, month: 29, all: null } as const;
type Period = keyof typeof PERIODS;

const TH = "px-4 py-3.5 text-left text-[13px] font-medium text-muted first:pl-6 last:pr-6";
const TD = "px-4 py-3.5 align-middle first:pl-6 last:pr-6";

/** `/platform/interest`: who asked for restaurant phones, copied them, or tapped Call. */
export default function InterestPage(props: PageProps<"/platform/interest">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Interest {...props} />
    </Suspense>
  );
}

async function Interest({ searchParams }: PageProps<"/platform/interest">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null; // the root layout shows sign-in or 403
  await connection();
  const asked = (await searchParams).period;
  const period: Period = typeof asked === "string" && Object.hasOwn(PERIODS, asked) ? (asked as Period) : "week";
  const back = PERIODS[period];
  const since = back === null ? null : daysAgo(back);
  const [locale, stats] = await Promise.all([getPlatformLocale(), listingStats(db, since)]);
  const t = platformTranslator(locale);

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} crumbs={[{ label: t("list.title"), href: "/platform" }, { label: t("interest.title") }]} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div className="flex max-w-2xl flex-col gap-2">
            <h1 className="type-h1">{t("interest.title")}</h1>
            <p className="text-[15px] leading-relaxed text-muted">{t("interest.intro")}</p>
          </div>
          <nav aria-label={t("interest.period")} className="flex flex-wrap rounded-full bg-surface p-1">
            {(Object.keys(PERIODS) as Period[]).map((p) => (
              <Link
                key={p}
                href={{ pathname: "/platform/interest", query: { period: p } }}
                aria-current={p === period ? "true" : undefined}
                className={cx("flex h-11 items-center rounded-full px-4 text-sm font-semibold transition-colors", p === period ? "bg-coal text-white" : "text-ink-2 hover:bg-tile")}
              >
                {t(`interest.${p}`)}
              </Link>
            ))}
          </nav>
        </header>

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Figure value={stats.people} label={t("interest.people")} main />
          <Figure value={stats.totals.reveal} label={t("interest.reveal")} />
          <Figure value={stats.totals.copy} label={t("interest.copy")} />
          <Figure value={stats.totals.call} label={t("interest.call")} />
        </dl>
        <p className="-mt-2 text-sm leading-relaxed text-muted">{t("interest.callNote")}</p>

        {stats.restaurants.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl bg-surface p-10 text-center">
            <Object3D name="phone" sizes="140px" className="mb-3 w-28" />
            <p className="type-h2">{t("interest.empty")}</p>
            <p className="text-[15px] text-muted">{t("interest.emptyHint")}</p>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
            <section aria-labelledby="top-title" className="flex min-w-0 flex-col gap-3">
              <h2 id="top-title" className="type-h2">
                {t("interest.topTitle")}
              </h2>
              <div className="relative overflow-x-auto rounded-lg bg-surface">
                <table className="w-full min-w-[560px] border-collapse text-[15px]">
                  <thead className="border-b border-line">
                    <tr>
                      <th scope="col" className={TH}>
                        {t("interest.colName")}
                      </th>
                      {(["colReveal", "colCopy", "colCall"] as const).map((key) => (
                        <th key={key} scope="col" className={`${TH} text-right`}>
                          {t(`interest.${key}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.restaurants.map((row) => {
                      const listing = findListing(row.listingId);
                      return (
                        <tr key={row.listingId} className="border-b border-line last:border-0">
                          <th scope="row" className={`${TD} text-left font-semibold`}>
                            {listing?.name ?? t("interest.gone")}
                            {listing?.address && <span className="block text-sm font-normal text-muted">{listing.address}</span>}
                          </th>
                          {[row.reveal, row.copy, row.call].map((n, i) => (
                            <td key={i} className={`${TD} text-right tabular-nums ${n === 0 ? "text-muted" : ""}`}>
                              {n}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="sources-title" className="flex flex-col gap-3">
              <h2 id="sources-title" className="type-h2">
                {t("interest.sourcesTitle")}
              </h2>
              <ul className="rounded-lg bg-surface px-6 py-2">
                {stats.sources.map((s) => (
                  <li key={s.source ?? ""} className="flex items-center justify-between gap-4 border-b border-line py-3.5 text-[15px] last:border-0">
                    <span className="truncate">{s.source ?? t("interest.direct")}</span>
                    <span className="font-semibold tabular-nums">{s.people}</span>
                  </li>
                ))}
              </ul>
              <p className="text-sm leading-relaxed text-muted">{t("interest.sourceHint")}</p>
            </section>
          </div>
        )}
      </main>
    </>
  );
}

function Figure({ value, label, main = false }: { value: number; label: string; main?: boolean }) {
  return (
    <div className={cx("flex flex-col gap-1 rounded-lg p-6", main ? "bg-lime" : "bg-surface")}>
      <dt className={cx("text-[15px] leading-snug", main ? "text-ink-2" : "text-muted")}>{label}</dt>
      <dd className="order-first text-[2.75rem] leading-none font-extrabold tracking-[-0.035em] tabular-nums">{value}</dd>
    </div>
  );
}
