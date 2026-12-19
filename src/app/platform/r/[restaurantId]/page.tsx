import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Section } from "@/components/admin/settings/Section";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { Chip } from "@/components/admin/ui/Chip";
import { CreateBranchForm } from "@/components/platform/branches/CreateBranchForm";
import { RestaurantEditor } from "@/components/platform/restaurants/RestaurantEditor";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { TeamPanel } from "@/components/platform/team/TeamPanel";
import { DeleteEntityButton } from "@/components/platform/ui/DeleteEntityButton";
import { StatusChip } from "@/components/platform/ui/StatusChip";
import { StatusControl } from "@/components/platform/ui/StatusControl";
import { loadTeam } from "@/lib/admin/queries";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTranslator } from "@/lib/platform/i18n";
import { listBranches, loadRestaurant } from "@/lib/platform/queries";

export const instant = false;

const uuid = z.uuid();

/** `/platform/r/[restaurantId]`: brand details, publish status, branches and owners. */
export default function RestaurantPage(props: PageProps<"/platform/r/[restaurantId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RestaurantDetail {...props} />
    </Suspense>
  );
}

async function RestaurantDetail({ params }: PageProps<"/platform/r/[restaurantId]">) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null;
  const { restaurantId } = await params;
  if (!uuid.safeParse(restaurantId).success) notFound();

  const [restaurant, branchRows, team, locale] = await Promise.all([
    loadRestaurant(restaurantId),
    listBranches(restaurantId),
    loadTeam(restaurantId, new Date()),
    getPlatformLocale(),
  ]);
  if (!restaurant) notFound();
  const t = platformTranslator(locale);
  const publishedBranches = branchRows.filter((b) => b.status === "published").length;

  return (
    <>
      <PlatformHeader
        locale={locale}
        userName={admin.name}
        crumbs={[{ label: t("list.title"), href: "/platform" }, { label: restaurant.name }]}
      />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-5 py-8 md:px-8">
        <header className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex flex-col gap-2">
            <p className="flex items-center gap-2 text-sm font-semibold tracking-wide text-gold-deep uppercase">
              {t("restaurant.eyebrow")}
              {restaurant.isDemo && <Chip tone="clearing">{t("list.demoBadge")}</Chip>}
            </p>
            <h1 className="font-display text-5xl leading-none font-semibold">{restaurant.name}</h1>
            <p className="font-mono text-sm text-muted">{restaurant.slug}</p>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <StatusControl kind="restaurant" id={restaurant.id} status={restaurant.status} />
            <p className="max-w-sm text-xs leading-relaxed text-muted md:text-right">
              {restaurant.status === "published" && publishedBranches === 0
                ? t("restaurant.publishedNoBranches")
                : t("restaurant.statusHint")}
            </p>
          </div>
        </header>

        <Section id="branches" title={t("branches.title")} hint={t("branches.hint")}>
          <div className="flex flex-col gap-3">
            {branchRows.length === 0 ? (
              <p className="rounded-md bg-cream px-4 py-3 text-sm text-muted">{t("branches.empty")}</p>
            ) : (
              <ul className="divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-surface">
                {branchRows.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/platform/r/${restaurant.id}/b/${b.id}`}
                      className="group flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-ivory"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-semibold group-hover:text-green-800">{b.name}</span>
                        <span className="font-mono text-xs text-muted">/r/{b.slug}</span>
                      </span>
                      <span className="text-sm text-muted">{[b.district, b.city].filter(Boolean).join(", ")}</span>
                      {!b.hasStaffChat && <Chip tone="warning">{t("branches.noStaffChat")}</Chip>}
                      <StatusChip status={b.status} label={t(`status.${b.status}`)} />
                      <span aria-hidden className="text-green-800 transition-transform duration-200 group-hover:translate-x-1">
                        →
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <CreateBranchForm restaurantId={restaurant.id} restaurantName={restaurant.name} />
          </div>
        </Section>

        <Section id="team" title={t("team.title")} hint={t("team.hint")}>
          <TeamPanel
            restaurantId={restaurant.id}
            team={team}
            botConfigured={Boolean(process.env.TELEGRAM_BOT_USERNAME)}
          />
        </Section>

        <Section id="details" title={t("restaurant.detailsTitle")} hint={t("restaurant.detailsHint")}>
          <RestaurantEditor restaurant={restaurant} />
        </Section>

        <Section id="danger" title={t("restaurant.dangerTitle")} hint={t("restaurant.dangerHint")}>
          <DeleteEntityButton kind="restaurant" id={restaurant.id} redirectTo="/platform" />
        </Section>
      </main>
    </>
  );
}
