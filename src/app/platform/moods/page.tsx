import { BadgeCheck, ExternalLink, Search } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { BUTTON, cx } from "@/components/admin/ui/styles";
import { MoodToggles } from "@/components/platform/moods/MoodToggles";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { searchKey } from "@/lib/listings/search";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTaxonomyTranslator, platformTranslator } from "@/lib/platform/i18n";
import { closesLate, hasMoodTag, matchesMood, MOOD_MIN_PLACES, moodLabelKey, MOODS, type Mood } from "@/lib/restaurants/moods";
import { CUISINES, isKnown } from "@/lib/restaurants/presentation";
import { listPublishedBranches, showDemo, type BranchCard } from "@/lib/restaurants/queries";

export const instant = false;

const PAGE_SIZE = 40;

const paramsSchema = z.object({
  q: z.string().trim().max(80).catch(""),
  only: z.union([z.enum(MOODS), z.literal("untagged")]).nullable().catch(null),
  page: z.coerce.number().int().min(1).max(100).catch(1),
});
type Params = z.infer<typeof paramsSchema>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

function hrefWith(params: Params, change: Partial<Params>): { pathname: string; query: Record<string, string> } {
  const next = { ...params, page: 1, ...change };
  const query: Record<string, string> = {};
  if (next.q) query.q = next.q;
  if (next.only) query.only = next.only;
  if (next.page > 1) query.page = String(next.page);
  return { pathname: "/platform/moods", query };
}

function filterCards(cards: readonly BranchCard[], { q, only }: Params): BranchCard[] {
  const words = searchKey(q).split(/\s+/).filter(Boolean);
  return cards.filter((card) => {
    if (only === "untagged" && MOODS.some((m) => hasMoodTag(card, m))) return false;
    if (only && only !== "untagged" && !hasMoodTag(card, only)) return false;
    return words.every((w) => card.searchText.includes(w));
  });
}

/** `/platform/moods`: tag places with moods (date night, family, live music…) in bulk. */
export default function MoodsPage(props: PageProps<"/platform/moods">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Moods {...props} />
    </Suspense>
  );
}

async function Moods({ searchParams }: PageProps<"/platform/moods">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null; // the root layout shows sign-in or 403
  await connection();
  const raw = await searchParams;
  const params = paramsSchema.parse({ q: first(raw.q) ?? "", only: first(raw.only) ?? null, page: first(raw.page) ?? 1 });
  const [locale, cards] = await Promise.all([getPlatformLocale(), listPublishedBranches(showDemo())]);
  const t = platformTranslator(locale);
  const tx = platformTaxonomyTranslator(locale);

  const label = (mood: Mood) => tx(moodLabelKey(mood) as never);
  const options = MOODS.map((mood) => ({ mood, label: label(mood) }));
  const counts = MOODS.map((mood) => ({ mood, count: cards.filter((card) => matchesMood(card, mood)).length }));

  const filtered = filterCards(cards, params);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageNo = Math.min(params.page, pages);
  const rows = filtered.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE);

  return (
    <>
      <PlatformHeader locale={locale} userName={admin.name} crumbs={[{ label: t("list.title"), href: "/platform" }, { label: t("moods.title") }]} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 md:px-8">
        <header className="flex max-w-2xl flex-col gap-2">
          <h1 className="type-h1">{t("moods.title")}</h1>
          <p className="text-[15px] leading-relaxed text-muted">{t("moods.intro", { min: MOOD_MIN_PLACES })}</p>
        </header>

        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {counts.map(({ mood, count }) => {
            const live = count >= MOOD_MIN_PLACES;
            const selected = params.only === mood;
            return (
              <li key={mood}>
                <Link
                  href={hrefWith(params, { only: selected ? null : mood })}
                  aria-current={selected ? "true" : undefined}
                  className={cx(
                    "flex h-full flex-col gap-1 rounded-lg px-5 py-4 transition-colors",
                    selected ? "bg-coal text-white" : "bg-surface hover:bg-tile",
                  )}
                >
                  <span className="text-[15px] font-semibold">{label(mood)}</span>
                  <span className="text-2xl font-extrabold tracking-[-0.03em] tabular-nums">{count}</span>
                  <span className={cx("text-sm", selected ? "text-white/75" : live ? "text-olive" : "text-muted")}>
                    {live ? t("moods.onSite") : t("moods.needMore", { count: MOOD_MIN_PLACES - count })}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center gap-3">
          <form action="/platform/moods" method="get" role="search" className="flex min-w-0 flex-1 gap-2">
            {params.only && <input type="hidden" name="only" value={params.only} />}
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{t("moods.search")}</span>
              <Search aria-hidden size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                name="q"
                defaultValue={params.q}
                maxLength={80}
                placeholder={t("moods.searchPlaceholder")}
                className="h-11 w-full rounded-full bg-surface pr-4 pl-11 text-[15px] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-coal)]"
              />
            </label>
            <button type="submit" className={BUTTON.secondary}>
              {t("moods.submit")}
            </button>
          </form>
          <nav className="flex rounded-full bg-surface p-1">
            {([null, "untagged"] as const).map((only) => (
              <Link
                key={only ?? "all"}
                href={hrefWith(params, { only })}
                aria-current={params.only === only ? "true" : undefined}
                className={cx(
                  "flex h-9 items-center rounded-full px-4 text-sm font-semibold transition-colors",
                  params.only === only ? "bg-coal text-white" : "text-ink-2 hover:bg-tile",
                )}
              >
                {only ? t("moods.untagged") : t("moods.all")}
              </Link>
            ))}
          </nav>
          <span className="text-sm text-muted tabular-nums">{t("moods.count", { count: filtered.length })}</span>
        </div>

        {rows.length === 0 ? (
          <p className="rounded-lg bg-surface px-6 py-10 text-center text-[15px] text-muted">{t("moods.empty")}</p>
        ) : (
          <ul className="flex flex-col overflow-hidden rounded-lg bg-surface">
            {rows.map((card) => {
              const cuisines = card.cuisines.filter((c) => isKnown(CUISINES, c)).map((c) => tx(`cuisine.${c}` as never));
              const district = card.district && tx.has(`district.${card.district}` as never) ? tx(`district.${card.district}` as never) : card.district;
              const autoLate = card.hoursKnown && closesLate(card.hours) && !hasMoodTag(card, "open-late");
              return (
                <li key={card.id} className="grid gap-3 border-b border-line px-5 py-4 last:border-0 md:grid-cols-[260px_minmax(0,1fr)] md:gap-6 md:px-6">
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 font-semibold">
                      <span className="truncate">{card.name}</span>
                      {card.bookingVia === "restaurant" && <BadgeCheck aria-label={t("moods.partner")} size={16} className="shrink-0 text-olive" />}
                    </span>
                    <span className="truncate text-sm text-muted">{[district, ...cuisines.slice(0, 2)].filter(Boolean).join(", ")}</span>
                    <a
                      href={`/${locale}/r/${card.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-fit items-center gap-1 text-sm font-medium text-olive hover:text-ink"
                    >
                      {t("moods.open")}
                      <ExternalLink aria-hidden size={13} />
                    </a>
                    {autoLate && <span className="text-xs text-muted">{t("moods.autoLate")}</span>}
                  </div>
                  <MoodToggles
                    branchId={card.id}
                    branchName={card.name}
                    active={MOODS.filter((m) => hasMoodTag(card, m))}
                    options={options}
                    errorText={t("moods.saveError")}
                  />
                </li>
              );
            })}
          </ul>
        )}

        {pages > 1 && (
          <nav className="flex items-center justify-between gap-4">
            <Link
              href={hrefWith(params, { page: Math.max(1, pageNo - 1) })}
              aria-disabled={pageNo === 1}
              className={cx(BUTTON.white, pageNo === 1 && "pointer-events-none opacity-40")}
            >
              {t("moods.prev")}
            </Link>
            <span className="text-sm text-muted tabular-nums">{t("moods.page", { page: pageNo, pages })}</span>
            <Link
              href={hrefWith(params, { page: Math.min(pages, pageNo + 1) })}
              aria-disabled={pageNo === pages}
              className={cx(BUTTON.white, pageNo === pages && "pointer-events-none opacity-40")}
            >
              {t("moods.next")}
            </Link>
          </nav>
        )}
      </main>
    </>
  );
}
