import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Section } from "@/components/admin/settings/Section";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { Chip } from "@/components/admin/ui/Chip";
import { BUTTON, NOTE } from "@/components/admin/ui/styles";
import { BranchMediaEditor } from "@/components/media/BranchMediaEditor";
import { BookingRulesEditor } from "@/components/platform/branches/BookingRulesEditor";
import { BranchEditor } from "@/components/platform/branches/BranchEditor";
import { HoursEditor } from "@/components/platform/branches/HoursEditor";
import { TelegramGroupCard } from "@/components/platform/branches/TelegramGroupCard";
import { TableBatchForm } from "@/components/platform/floor/TableBatchForm";
import { TablesEditor } from "@/components/platform/floor/TablesEditor";
import { ZonesEditor } from "@/components/platform/floor/ZonesEditor";
import { PlatformHeader } from "@/components/platform/shell/PlatformHeader";
import { DeleteEntityButton } from "@/components/platform/ui/DeleteEntityButton";
import { StatusControl } from "@/components/platform/ui/StatusControl";
import { loadLayout } from "@/lib/admin/queries";
import { resolveBookingSettings } from "@/lib/booking-settings";
import { getPlatformLocale, loadPlatformAdmin } from "@/lib/platform/access";
import { platformTranslator } from "@/lib/platform/i18n";
import { loadBranch, loadRestaurant } from "@/lib/platform/queries";
import { nextTableNumber } from "@/lib/platform/table-batch";

export const instant = false;

const uuid = z.uuid();

type Props = PageProps<"/platform/r/[restaurantId]/b/[branchId]">;

/** `/platform/r/[restaurantId]/b/[branchId]`: listing fields, status, hours, booking rules, zones and tables. */
export default function BranchPage(props: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <BranchDetail {...props} />
    </Suspense>
  );
}

async function BranchDetail({ params }: Props) {
  const admin = await loadPlatformAdmin();
  if (!admin) return null;
  const { restaurantId, branchId } = await params;
  if (!uuid.safeParse(restaurantId).success || !uuid.safeParse(branchId).success) notFound();

  const [branch, restaurant, layout, locale] = await Promise.all([
    loadBranch(restaurantId, branchId),
    loadRestaurant(restaurantId),
    loadLayout(branchId),
    getPlatformLocale(),
  ]);
  if (!branch || !restaurant) notFound();
  const t = platformTranslator(locale);
  const activeTables = layout.tables.filter((tb) => tb.isActive);
  const seats = activeTables.reduce((sum, tb) => sum + tb.seatsMax, 0);
  const live = branch.status === "published" && restaurant.status === "published";
  const opsChatConfigured = Boolean(process.env.TELEGRAM_STAFF_CHAT_ID?.trim());
  const botConfigured = Boolean(process.env.TELEGRAM_BOT_USERNAME?.trim());

  return (
    <>
      <PlatformHeader
        locale={locale}
        userName={admin.name}
        crumbs={[
          { label: t("list.title"), href: "/platform" },
          { label: restaurant.name, href: `/platform/r/${restaurant.id}` },
          { label: branch.name },
        ]}
      />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 md:px-8">
        <header className="mb-4 flex flex-wrap items-end justify-between gap-5">
          <div className="flex flex-col gap-2">
            <p className="text-[15px] text-muted">{t("branch.eyebrow")}</p>
            <h1 className="type-h1">{branch.name}</h1>
            <p className="flex flex-wrap items-center gap-2 text-[15px] text-muted">
              <span>/r/{branch.slug}</span>
              <Chip tone={live ? "success" : "quiet"}>{live ? t("branch.live") : t("branch.notLive")}</Chip>
              <Chip tone="neutral">{t("branch.tablesSummary", { tables: activeTables.length, seats })}</Chip>
              <Chip tone={branch.bookingVia === "restaurant" ? "success" : "quiet"}>
                {t(`branch.telegramGroup.mode.${branch.bookingVia}`)}
              </Chip>
              {branch.staffChatId !== null ? (
                <Chip tone="neutral">
                  {branch.staffChatTitle ?? t("branches.groupConnected")}
                </Chip>
              ) : opsChatConfigured ? (
                <Chip tone="quiet">{t("branches.joybandGroup")}</Chip>
              ) : (
                <Chip tone="warning">{t("branches.noStaffChat")}</Chip>
              )}
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 md:items-end">
            <StatusControl kind="branch" id={branch.id} status={branch.status} />
            <div className="flex flex-wrap gap-2">
              {live && (
                <Link href={`/r/${branch.slug}`} target="_blank" className={BUTTON.ghost}>
                  {t("branch.viewPublic")} <ArrowUpRight aria-hidden size={18} strokeWidth={2.4} />
                </Link>
              )}
            </div>
          </div>
        </header>

        {!live && (
          <p className={NOTE.strong}>
            {restaurant.status !== "published" ? t("branch.restaurantNotPublished") : t("branch.branchNotPublished")}
          </p>
        )}

        <Section
          id="telegram"
          title={t("branch.telegramGroup.title")}
          hint={t("branch.telegramGroup.hint")}
        >
          <TelegramGroupCard
            branchId={branch.id}
            staffChatId={branch.staffChatId}
            staffChatTitle={branch.staffChatTitle}
            bookingVia={branch.bookingVia}
            botConfigured={botConfigured}
            opsChatConfigured={opsChatConfigured}
          />
        </Section>

        <Section id="listing" title={t("branch.listingTitle")} hint={t("branch.listingHint")}>
          <BranchEditor branch={branch} />
        </Section>

        <Section id="media" title={t("branch.mediaTitle")} hint={t("branch.mediaHint")}>
          <BranchMediaEditor
            branchId={branch.id}
            branchName={branch.name}
            canEditLogo
            media={{ coverUrl: branch.coverUrl, menuUrl: branch.menuUrl, photos: branch.photos, logoUrl: restaurant.logoUrl }}
          />
        </Section>

        <Section id="hours" title={t("branch.hoursTitle")} hint={t("branch.hoursHint")}>
          <HoursEditor branchId={branch.id} initial={branch.hours} />
        </Section>

        <Section id="rules" title={t("branch.rulesTitle")} hint={t("branch.rulesHint")}>
          <BookingRulesEditor branchId={branch.id} initial={resolveBookingSettings(branch.bookingSettings)} />
        </Section>

        <Section id="zones" title={t("floor.zonesTitle")} hint={t("floor.zonesHint")}>
          <ZonesEditor branchId={branch.id} zones={layout.zones} tables={layout.tables} />
        </Section>

        <Section id="tables" title={t("floor.tablesTitle")} hint={t("floor.tablesHint")}>
          <div className="flex flex-col gap-4">
            <TableBatchForm
              key={layout.tables.length}
              branchId={branch.id}
              zones={layout.zones}
              nextNumber={nextTableNumber(layout.tables.map((tb) => tb.label))}
            />
            <TablesEditor branchId={branch.id} zones={layout.zones} tables={layout.tables} />
          </div>
        </Section>

        <Section id="danger" title={t("branch.dangerTitle")} hint={t("branch.dangerHint")}>
          <DeleteEntityButton kind="branch" id={branch.id} redirectTo={`/platform/r/${restaurant.id}`} />
        </Section>
      </main>
    </>
  );
}
