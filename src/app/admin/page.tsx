import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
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
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-5 py-10 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold tracking-wide text-gold-deep uppercase">Joyband</p>
          <h1 className="text-3xl font-bold">{t("picker.title", { name: user?.name ?? "" })}</h1>
          <p className="text-sm text-muted">{t("picker.subtitle", { count: branches.length })}</p>
        </div>
        <LogoutButton />
      </header>
      {[...groups].map(([restaurant, list]) => (
        <section key={restaurant} aria-labelledby={`r-${list[0].id}`} className="flex flex-col gap-3">
          <h2 id={`r-${list[0].id}`} className="flex items-baseline gap-3 text-lg font-bold">
            {restaurant}
            <span className="text-sm font-medium text-muted">{t("picker.branches", { count: list.length })}</span>
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((b) => {
              const stats = statsByBranch.get(b.id);
              return (
                <li key={b.id}>
                  <Link
                    href={`/admin/b/${b.slug}`}
                    className="group flex min-h-32 flex-col justify-between gap-3 rounded-lg border border-hairline bg-surface p-5 transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-green-800/40 hover:shadow-[0_10px_30px_rgba(20,33,28,0.08)] active:translate-y-0"
                  >
                    <div className="flex flex-col gap-2">
                      <span className="text-base font-semibold">{b.name}</span>
                      {stats && (
                        <div className="flex flex-wrap gap-1.5">
                          {stats.requests > 0 && (
                            <Chip tone="warning">{t("picker.requests", { count: stats.requests })}</Chip>
                          )}
                          {stats.seated > 0 && (
                            <Chip tone="success">{t("picker.seated", { count: stats.seated })}</Chip>
                          )}
                          <Chip tone="quiet">
                            {t("picker.freeTables", { free: stats.freeTables, total: stats.totalTables })}
                          </Chip>
                        </div>
                      )}
                    </div>
                    <span className="flex items-center justify-between text-sm text-muted">
                      {b.district ?? ""}
                      <span className="font-semibold text-green-800 transition-transform duration-200 group-hover:translate-x-1">
                        {t("picker.open")} →
                      </span>
                    </span>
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
