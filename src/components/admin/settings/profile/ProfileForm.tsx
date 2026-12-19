"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { TagPicker } from "@/components/platform/branches/TagPicker";
import { PerksFields } from "@/components/platform/branches/PerksFields";
import { saveBranchProfile } from "@/lib/admin/actions/profile";
import {
  branchProfileSchema,
  profileDraftToInput,
  profileToDraft,
  type BranchProfile,
  type ProfileDraft,
  type ProfileTextField,
} from "@/lib/admin/profile";
import type { TaxonomyLabels } from "@/lib/admin/taxonomy-labels";
import { BUTTON, INPUT, LABEL, cx } from "../../ui/styles";
import { useActionRunner } from "../../useActionRunner";

const TEXTAREA = cx(INPUT, "min-h-28 py-2 text-sm leading-relaxed");

interface ProfileFormProps {
  branchId: string;
  profile: BranchProfile;
  taxonomy: TaxonomyLabels;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-hairline pt-5 first:border-0 first:pt-0 md:grid-cols-2">
      <legend className="contents">
        <span className="text-sm font-bold tracking-wide text-gold-deep uppercase md:col-span-2">{title}</span>
      </legend>
      {children}
    </fieldset>
  );
}

/** What guests see on the branch page: names, address, contacts, cuisine, about, perks. */
export function ProfileForm({ branchId, profile, taxonomy }: ProfileFormProps) {
  const t = useTranslations("Admin.settings.profile");
  const { run, pending } = useActionRunner();
  const [draft, setDraft] = useState<ProfileDraft>(() => profileToDraft(profile));
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const bad = (key: string) => invalidFields.includes(key);

  const text = (key: ProfileTextField, opts: { wide?: boolean; type?: string; placeholder?: string; inputMode?: "numeric" | "tel" } = {}) => (
    <label className={cx(LABEL, opts.wide && "md:col-span-2")}>
      {t(`field.${key}`)}
      <input
        className={cx(INPUT, bad(key) && "border-alert")}
        type={opts.type ?? "text"}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={bad(key)}
      />
    </label>
  );

  const area = (key: ProfileTextField, wide = false) => (
    <label className={cx(LABEL, wide && "md:col-span-2")}>
      {t(`field.${key}`)}
      <textarea className={cx(TEXTAREA, bad(key) && "border-alert")} value={draft[key]} maxLength={4000} onChange={(e) => set(key, e.target.value)} />
    </label>
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = profileDraftToInput(branchId, draft);
    const parsed = branchProfileSchema.safeParse(input);
    if (!parsed.success) {
      setInvalidFields([...new Set(parsed.error.issues.map((i) => String(i.path[0])))]);
      return;
    }
    setInvalidFields([]);
    run(() => saveBranchProfile(input), { success: t("saved") });
  };

  const occasionLabels = Object.fromEntries(taxonomy.occasions.map((o) => [o.value, o.label]));

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <Group title={t("group.basics")}>
        {text("name")}
        {text("district")}
        {text("addressUz", { wide: true })}
        {text("addressRu", { wide: true })}
        {text("addressEn", { wide: true })}
      </Group>

      <Group title={t("group.contacts")}>
        {text("phone", { type: "tel", inputMode: "tel", placeholder: "+998 90 123 45 67" })}
        {text("instagram", { placeholder: "joyband.uz" })}
        {text("telegram", { placeholder: "@joyband" })}
      </Group>

      <Group title={t("group.profile")}>
        <TagPicker label={t("field.cuisines")} options={taxonomy.cuisines} value={draft.cuisines} onChange={(v) => set("cuisines", v)} />
        <TagPicker label={t("field.features")} options={taxonomy.features} value={draft.features} onChange={(v) => set("features", v)} />
        <TagPicker label={t("field.occasions")} options={taxonomy.occasions} value={draft.occasions} onChange={(v) => set("occasions", v)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={LABEL}>
            {t("field.priceLevel")}
            <select className={cx(INPUT, bad("priceLevel") && "border-alert")} value={draft.priceLevel} onChange={(e) => set("priceLevel", e.target.value)}>
              <option value="">—</option>
              {taxonomy.prices.map((p) => (
                <option key={p.value} value={p.value}>
                  {"$".repeat(Number(p.value))} · {p.label}
                </option>
              ))}
            </select>
          </label>
          {text("avgBillUzs", { inputMode: "numeric", placeholder: "250000" })}
          <div className="sm:col-span-2">{text("dressCode")}</div>
        </div>
      </Group>

      <Group title={t("group.about")}>
        {area("aboutUz")}
        {area("aboutRu")}
        {area("aboutEn", true)}
      </Group>

      <Group title={t("group.perks")}>
        <div className="md:col-span-2">
          <PerksFields
            occasions={draft.occasions}
            perks={draft.perks}
            onChange={(v) => set("perks", v)}
            labels={{ none: t("perksNoOccasions"), placeholder: t("perkPlaceholder"), occasion: occasionLabels }}
          />
        </div>
      </Group>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-hairline bg-ivory/95 px-1 py-3 backdrop-blur">
        <button type="submit" disabled={pending} className={BUTTON.primary}>
          {t("save")}
        </button>
        {invalidFields.length > 0 && (
          <p role="alert" className="text-sm font-medium text-alert">
            {t("invalid", {
              fields: invalidFields
                .map((f) => (f === "perks" || f === "cuisines" || f === "features" || f === "occasions" ? t(`field.${f}`) : t(`field.${f as ProfileTextField}`)))
                .join(", "),
            })}
          </p>
        )}
      </div>
    </form>
  );
}
