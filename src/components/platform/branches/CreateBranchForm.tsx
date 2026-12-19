"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUTTON, INPUT, LABEL } from "@/components/admin/ui/styles";
import { createBranchAction } from "@/lib/platform/actions/branches";
import { createBranchSchema } from "@/lib/platform/schemas";
import { slugify } from "@/lib/platform/slug";
import { usePlatformAction } from "../ui/PlatformToast";
import { SlugField } from "../ui/SlugField";

const DEFAULT_CITY = "Tashkent";

/** New branch: name, public slug (from restaurant + branch name) and city. Details are edited on its page. */
export function CreateBranchForm({ restaurantId, restaurantName }: { restaurantId: string; restaurantName: string }) {
  const t = useTranslations("Platform.branches");
  const router = useRouter();
  const { run, pending } = usePlatformAction();
  const [name, setName] = useState("");
  const [city, setCity] = useState(DEFAULT_CITY);
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const effectiveSlug = slugTouched ? slug : slugify(name ? `${restaurantName} ${name}` : "");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createBranchSchema.safeParse({ restaurantId, name, slug: effectiveSlug, city });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    run(() => createBranchAction(parsed.data), {
      success: t("created"),
      onDone: (data) => {
        if (data) router.push(`/platform/r/${restaurantId}/b/${data.id}`);
      },
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-md border border-dashed border-hairline-strong bg-ivory/60 p-4 md:grid-cols-[1fr_1fr_160px_auto] md:items-start">
      <label className={LABEL}>
        {t("name")}
        <input
          className={INPUT}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("namePlaceholder")}
          maxLength={120}
          required
        />
      </label>
      <SlugField
        value={effectiveSlug}
        prefix="/r/"
        onChange={(v) => {
          setSlugTouched(true);
          setSlug(v);
        }}
        onReset={slugTouched ? () => setSlugTouched(false) : undefined}
      />
      <label className={LABEL}>
        {t("city")}
        <input className={INPUT} value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} required />
      </label>
      <div className="flex flex-col gap-1.5">
        <span aria-hidden className="hidden text-sm md:block">&nbsp;</span>
        <button type="submit" disabled={pending || !name.trim()} className={BUTTON.primary}>
          {t("create")}
        </button>
      </div>
      {invalid && (
        <p role="alert" className="text-sm font-medium text-alert md:col-span-4">
          {t("invalid")}
        </p>
      )}
    </form>
  );
}
