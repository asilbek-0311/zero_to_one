import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArtTile } from "@/components/art/ArtTile";
import { restaurantArt } from "@/components/art/cuisine-art";
import { LogoMark } from "@/components/ui/Logo";
import { Forbidden } from "@/components/admin/auth/Forbidden";
import { LogoutButton } from "@/components/admin/shell/LogoutButton";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { Chip } from "@/components/admin/ui/Chip";
import { getAdminLocale, getAuthContext, getCurrentUser, listAccessibleBranches } from "@/lib/admin/access";
import { adminTranslator } from "@/lib/admin/i18n";
import { loadBranchPickerStats } from "@/lib/admin/queries";
import type { BranchSummary } from "@/lib/admin/types";
import { toLocalDate } from "@/lib/time";

export const instant = false;

/** `/admin`: choose a branch; skipped when the user has exactly one (SPEC 6.2). */
export default function AdminIndexPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BranchPicker />
    </Suspense>
  );
}

async function BranchPicker() {
  const ctx = await getAuthContext();
  if (!ctx) return null; // the root layout shows the sign-in screen
  const branches = await listAccessibleBranches(ctx);
  if (branches.length === 0) return <Forbidden />;
  if (branches.length === 1) redirect(`/admin/b/${branches[0].slug}`);

  const now = new Date();
  const [user, locale, statsByBranch] = await Promise.all([
    getCurrentUser(),
    getAdminLocale(),
    loadBranchPickerStats(
      branches.map((b) => b.id),
      toLocalDate(now),
      now,
    ),
  ]);
  const t = adminTranslator(locale);
  const groups = Map.groupBy(branches, (b: BranchSummary) => b.restaurantName);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-6 md:px-8 md:py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <LogoMark className="size-14 text-2xl" />
          <div>
            <h1 className="type-h2">{t("picker.title", { name: user?.name ?? "" })}</h1>
            <p className="mt-1 text-[15px] text-muted">{t("picker.subtitle", { count: branches.length })}</p>
          </div>
        </div>
        <LogoutButton className="bg-surface!" />
      </header>
      {[...groups].map(([restaurant, list]) => (
        <section key={restaurant} aria-labelledby={`r-${list[0].id}`} className="flex flex-col gap-4">
          <h2 id={`r-${list[0].id}`} className="type-h2 flex flex-wrap items-baseline gap-x-3">
            {restaurant}
            <span className="text-[15px] font-medium tracking-normal text-muted">{t("picker.branches", { count: list.length })}</span>
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((b, index) => {
              const stats = statsByBranch.get(b.id);
              return (
                <li key={b.id}>
                  <Link
                    href={`/admin/b/${b.slug}`}
                    className="group flex h-full flex-col gap-5 rounded-lg bg-surface p-3"
                  >
                    <ArtTile
                      art={restaurantArt(b.cuisines, index)}
                      sizes="(min-width: 1024px) 360px, 90vw"
                      small
                      className="aspect-[2/1] rounded-[22px]"
                      objectClassName="w-[46%]"
                      shapeClassName="-right-[4%] -bottom-[50%] h-[150%]"
                    >
                      {stats && stats.requests > 0 && (
                        <span className="absolute top-3 left-3 flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 text-sm font-bold">
                          <span aria-hidden className="admin-pulse size-2.5 rounded-full bg-alert-dot" />
                          {t("picker.requests", { count: stats.requests })}
                        </span>
                      )}
                    </ArtTile>
                    <div className="flex flex-1 items-start justify-between gap-4 px-2 pb-2">
                      <div className="flex min-w-0 flex-col gap-2.5">
                        <span className="type-h3">{b.name}</span>
                        {stats && (
                          <span className="flex flex-wrap gap-1.5">
                            {stats.seated > 0 && <Chip tone="success">{t("picker.seated", { count: stats.seated })}</Chip>}
                            <Chip>{t("picker.freeTables", { free: stats.freeTables, total: stats.totalTables })}</Chip>
                          </span>
                        )}
                      </div>
                      <span className="flex size-12 shrink-0 items-center justify-center self-end rounded-full bg-plum text-white transition-transform duration-200 group-hover:translate-x-1">
                        <ArrowRight aria-hidden size={20} strokeWidth={2.4} />
                        <span className="sr-only">{t("picker.open")}</span>
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}
