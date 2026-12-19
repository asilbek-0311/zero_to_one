import { BranchMediaEditor } from "@/components/media/BranchMediaEditor";
import type { BranchAccess } from "@/lib/admin/access";
import type { AdminTranslator } from "@/lib/admin/i18n";
import type { BranchProfileData } from "@/lib/admin/profile-queries";
import type { TaxonomyLabels } from "@/lib/admin/taxonomy-labels";
import { Section } from "../Section";
import { ProfileForm } from "./ProfileForm";

interface ProfileSectionProps {
  access: BranchAccess;
  data: BranchProfileData;
  taxonomy: TaxonomyLabels;
  t: AdminTranslator;
}

/** Settings blocks for the guest page: photos first (saved instantly), then the text profile. */
export function ProfileSection({ access, data, taxonomy, t }: ProfileSectionProps) {
  return (
    <>
      <Section id="photos" title={t("settings.profile.photosTitle")} hint={t("settings.profile.photosHint")}>
        <BranchMediaEditor
          branchId={access.branch.id}
          branchName={access.branch.name}
          media={data.media}
          canEditLogo={access.role === "owner"}
        />
      </Section>
      <Section id="profile" title={t("settings.profile.title")} hint={t("settings.profile.hint")}>
        <ProfileForm branchId={access.branch.id} profile={data.profile} taxonomy={taxonomy} />
      </Section>
    </>
  );
}
