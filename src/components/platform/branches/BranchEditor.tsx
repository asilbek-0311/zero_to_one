"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { BUTTON, INPUT, LABEL, cx } from "@/components/admin/ui/styles";
import { updateBranchAction } from "@/lib/platform/actions/branches";
import { branchToDraft, draftToInput, type BranchDraft } from "@/lib/platform/branch-draft";
import type { PlatformBranch } from "@/lib/platform/queries";
import { updateBranchSchema } from "@/lib/platform/schemas";
import { CUISINES, FEATURES, OCCASIONS } from "@/lib/restaurants/presentation";
import { usePlatformAction } from "../ui/PlatformToast";
import { SlugField } from "../ui/SlugField";
import { PerksFields } from "./PerksFields";
import { TagPicker } from "./TagPicker";

const TEXTAREA = cx(INPUT, "min-h-24 py-2 text-sm leading-relaxed");
const PRICE_LEVELS = ["1", "2", "3", "4"] as const;

type TextKey = { [K in keyof BranchDraft]: BranchDraft[K] extends string ? K : never }[keyof BranchDraft];

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-4 border-t border-hairline pt-5 first:border-0 first:pt-0 md:grid-cols-2">
      <legend className="contents">
        <span className="flex flex-col gap-0.5 md:col-span-2">
          <span className="text-sm font-bold tracking-wide text-gold-deep uppercase">{title}</span>
          {hint && <span className="text-xs leading-relaxed font-normal text-muted">{hint}</span>}
        </span>
      </legend>
      {children}
    </fieldset>
  );
}

/** Every listing field of a branch in one form, grouped the way the guest page reads. */
export function BranchEditor({ branch }: { branch: PlatformBranch }) {
  const t = useTranslations("Platform.branch");
  const tx = useTranslations("Taxonomy");
  const { run, pending } = usePlatformAction();
  const [draft, setDraft] = useState<BranchDraft>(() => branchToDraft(branch));
  const [invalidFields, setInvalidFields] = useState<string[]>([]);
  // The media editor saves a menu image straight away; take the new value so a later save does not undo it.
  const [syncedMenu, setSyncedMenu] = useState(branch.menuUrl);
  if (syncedMenu !== branch.menuUrl) {
    setSyncedMenu(branch.menuUrl);
    setDraft((d) => ({ ...d, menuUrl: branch.menuUrl ?? "" }));
  }
  const set = <K extends keyof BranchDraft>(key: K, value: BranchDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const text = (key: TextKey, opts: { wide?: boolean; type?: string; placeholder?: string; inputMode?: "numeric" | "decimal" | "tel" | "url" } = {}) => (
    <label className={cx(LABEL, opts.wide && "md:col-span-2")}>
      {t(`field.${key}`)}
      <input
        className={cx(INPUT, invalidFields.includes(key) && "border-alert")}
        type={opts.type ?? "text"}
        inputMode={opts.inputMode}
        placeholder={opts.placeholder}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        aria-invalid={invalidFields.includes(key)}
      />
    </label>
  );

  const area = (key: TextKey, wide = false) => (
    <label className={cx(LABEL, wide && "md:col-span-2")}>
      {t(`field.${key}`)}
      <textarea
        className={cx(TEXTAREA, invalidFields.includes(key) && "border-alert")}
        value={draft[key]}
        onChange={(e) => set(key, e.target.value)}
        maxLength={4000}
      />
    </label>
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = draftToInput(branch.id, draft);
    const parsed = updateBranchSchema.safeParse(input);
    if (!parsed.success) {
      setInvalidFields([...new Set(parsed.error.issues.map((i) => String(i.path[0])))]);
      return;
    }
    setInvalidFields([]);
    run(() => updateBranchAction(input), { success: t("saved") });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <Group title={t("group.basics")}>
        {text("name")}
        <SlugField value={draft.slug} prefix="/r/" onChange={(v) => set("slug", v)} />
        {text("city")}
        {text("district")}
      </Group>

      <Group title={t("group.location")} hint={t("group.locationHint")}>
        {text("addressUz", { wide: true })}
        {text("addressRu", { wide: true })}
        {text("addressEn", { wide: true })}
        {text("lat", { inputMode: "decimal", placeholder: "41.3111" })}
        {text("lng", { inputMode: "decimal", placeholder: "69.2797" })}
      </Group>

      <Group title={t("group.contacts")}>
        {text("phone", { type: "tel", inputMode: "tel", placeholder: "+998 90 123 45 67" })}
        {text("staffChatId", { inputMode: "numeric", placeholder: "-1001234567890" })}
        <p className="-mt-2 text-xs leading-relaxed text-muted md:col-start-2">{t("staffChatHint")}</p>
        {text("instagram", { placeholder: "joyband.uz" })}
        {text("telegram", { placeholder: "@joyband" })}
      </Group>

      <Group title={t("group.profile")}>
        <TagPicker
          label={t("field.cuisines")}
          options={CUISINES.map((c) => ({ value: c, label: tx(`cuisine.${c}`) }))}
          value={draft.cuisines}
          onChange={(v) => set("cuisines", v)}
        />
        <TagPicker
          label={t("field.features")}
          options={FEATURES.map((f) => ({ value: f, label: tx(`feature.${f}`) }))}
          value={draft.features}
          onChange={(v) => set("features", v)}
        />
        <TagPicker
          label={t("field.occasions")}
          options={OCCASIONS.map((o) => ({ value: o, label: tx(`occasion.${o}`) }))}
          value={draft.occasions}
          onChange={(v) => set("occasions", v)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={LABEL}>
            {t("field.priceLevel")}
            <select className={INPUT} value={draft.priceLevel} onChange={(e) => set("priceLevel", e.target.value)}>
              <option value="">—</option>
              {PRICE_LEVELS.map((p) => (
                <option key={p} value={p}>
                  {"$".repeat(Number(p))} · {tx(`price.${p}`)}
                </option>
              ))}
            </select>
          </label>
          {text("avgBillUzs", { inputMode: "numeric", placeholder: "250000" })}
          <div className="sm:col-span-2">{text("dressCode")}</div>
        </div>
      </Group>

      <Group title={t("group.media")} hint={t("group.mediaHint")}>
        {text("menuUrl", { inputMode: "url", placeholder: "https://", wide: true })}
      </Group>

      <Group title={t("group.about")}>
        {area("aboutUz")}
        {area("aboutRu")}
        {area("aboutEn", true)}
      </Group>

      <Group title={t("group.perks")} hint={t("group.perksHint")}>
        <div className="md:col-span-2">
          <PerksFields
            occasions={draft.occasions}
            perks={draft.perks}
            onChange={(v) => set("perks", v)}
            labels={{
              none: t("perksNoOccasions"),
              placeholder: t("perkPlaceholder"),
              occasion: Object.fromEntries(OCCASIONS.map((o) => [o, tx(`occasion.${o}`)])),
            }}
          />
        </div>
      </Group>

      <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-3 border-t border-hairline bg-ivory/95 px-1 py-3 backdrop-blur">
        <button type="submit" disabled={pending} className={BUTTON.primary}>
          {t("save")}
        </button>
        {invalidFields.length > 0 && (
          <p role="alert" className="text-sm font-medium text-alert">
            {t("invalid", { fields: invalidFields.map((f) => t(`field.${f as TextKey}`)).join(", ") })}
          </p>
        )}
      </div>
    </form>
  );
}
