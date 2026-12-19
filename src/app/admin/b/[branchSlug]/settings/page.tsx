import { Suspense } from "react";
import { Forbidden } from "@/components/admin/auth/Forbidden";
import { BookingSettingsForm } from "@/components/admin/settings/BookingSettingsForm";
import { FloorSetup } from "@/components/admin/settings/FloorSetup";
import { OpeningHoursForm } from "@/components/admin/settings/OpeningHoursForm";
import { ProfileSection } from "@/components/admin/settings/profile/ProfileSection";
import { TeamSection } from "@/components/admin/settings/TeamSection";
import { TelegramGroupSection } from "@/components/admin/settings/TelegramGroupSection";
import { PageSkeleton } from "@/components/admin/shell/PageSkeleton";
import { getAdminLocale, loadBranchAccess } from "@/lib/admin/access";
import { adminTranslator } from "@/lib/admin/i18n";
import { loadBranchProfile } from "@/lib/admin/profile-queries";
import { loadLayout, loadTeam } from "@/lib/admin/queries";
import { taxonomyLabels } from "@/lib/admin/taxonomy-labels";
import { resolveBookingSettings } from "@/lib/booking-settings";

export const instant = false;

/** `/admin/b/[branchSlug]/settings`: profile and photos, booking rules, opening hours, zones and tables. Manager and owner. */
export default function SettingsPage(props: PageProps<"/admin/b/[branchSlug]/settings">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Settings {...props} />
    </Suspense>
  );
}

async function Settings({ params }: PageProps<"/admin/b/[branchSlug]/settings">) {
  const { branchSlug } = await params;
  const access = await loadBranchAccess(branchSlug);
  if (!access || !access.can.manage) return <Forbidden />;
  const [layout, locale, profile, team] = await Promise.all([
    loadLayout(access.branch.id),
    getAdminLocale(),
    loadBranchProfile(access),
    access.can.manageTeam ? loadTeam(access.branch.restaurantId, new Date()) : Promise.resolve(null),
  ]);
  const t = adminTranslator(locale);

  return (
    <div className="relative min-h-0 flex-1 overflow-y-auto">
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-3 pt-2 pb-8 md:px-4">
        <header className="px-2 py-4">
          <p className="text-[15px] text-muted">{access.branch.restaurantName}</p>
          <h1 className="type-h1">{t("settings.title", { branch: access.branch.name })}</h1>
        </header>
        <TelegramGroupSection
          branchId={access.branch.id}
          staffChatId={access.branch.staffChatId}
          staffChatTitle={access.branch.staffChatTitle}
          botConfigured={Boolean(process.env.TELEGRAM_BOT_USERNAME)}
        />
        {profile && <ProfileSection access={access} data={profile} taxonomy={taxonomyLabels(locale)} t={t} />}
        <BookingSettingsForm branchId={access.branch.id} initial={resolveBookingSettings(access.branch.bookingSettings)} />
        <OpeningHoursForm branchId={access.branch.id} initial={access.branch.hours} />
        {access.can.editFloor && <FloorSetup branchId={access.branch.id} zones={layout.zones} tables={layout.tables} />}
        {team && <TeamSection branchId={access.branch.id} currentUserId={access.userId} team={team} />}
      </main>
    </div>
  );
}
