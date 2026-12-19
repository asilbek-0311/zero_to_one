"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { BUTTON, INPUT, LABEL, cx } from "@/components/admin/ui/styles";
import { updateRestaurantAction } from "@/lib/platform/actions/restaurants";
import type { PlatformRestaurant } from "@/lib/platform/queries";
import { updateRestaurantSchema } from "@/lib/platform/schemas";
import { usePlatformAction } from "../ui/PlatformToast";
import { SlugField } from "../ui/SlugField";

type Draft = Omit<PlatformRestaurant, "id" | "status" | "createdAt">;

const TEXTAREA = cx(INPUT, "min-h-24 py-2 text-sm leading-relaxed");

/** Brand fields: name, slug, logo and the per-locale description. */
export function RestaurantEditor({ restaurant }: { restaurant: PlatformRestaurant }) {
  const t = useTranslations("Platform.restaurant");
  const { run, pending } = usePlatformAction();
  const [draft, setDraft] = useState<Draft>({
    name: restaurant.name,
    slug: restaurant.slug,
    logoUrl: restaurant.logoUrl,
    descriptionUz: restaurant.descriptionUz,
    descriptionRu: restaurant.descriptionRu,
    descriptionEn: restaurant.descriptionEn,
    isDemo: restaurant.isDemo,
  });
  const [invalid, setInvalid] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = updateRestaurantSchema.safeParse({ restaurantId: restaurant.id, ...draft });
    setInvalid(!parsed.success);
    if (parsed.success) run(() => updateRestaurantAction(parsed.data), { success: t("saved") });
  };

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <label className={LABEL}>
        {t("name")}
        <input className={INPUT} value={draft.name} onChange={(e) => set("name", e.target.value)} maxLength={120} required />
      </label>
      <SlugField value={draft.slug} onChange={(v) => set("slug", v)} />
      <label className={cx(LABEL, "md:col-span-2")}>
        {t("logoUrl")}
        <input
          className={INPUT}
          type="text"
          inputMode="url"
          placeholder="https://"
          value={draft.logoUrl ?? ""}
          onChange={(e) => set("logoUrl", e.target.value)}
        />
      </label>
      {(["Uz", "Ru", "En"] as const).map((suffix) => {
        const key = `description${suffix}` as const;
        return (
          <label key={key} className={cx(LABEL, suffix === "En" && "md:col-span-2")}>
            {t(`description${suffix}`)}
            <textarea
              className={TEXTAREA}
              value={draft[key] ?? ""}
              onChange={(e) => set(key, e.target.value)}
              maxLength={4000}
            />
          </label>
        );
      })}
      <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium md:col-span-2">
        <input
          type="checkbox"
          checked={draft.isDemo}
          onChange={(e) => set("isDemo", e.target.checked)}
          className="size-5 accent-green-800"
        />
        {t("isDemo")}
        <span className="font-normal text-muted">— {t("isDemoHint")}</span>
      </label>
      <div className="flex items-center gap-3 md:col-span-2">
        <button type="submit" disabled={pending} className={BUTTON.primary}>
          {t("save")}
        </button>
        {invalid && (
          <p role="alert" className="text-sm font-medium text-alert">
            {t("invalid")}
          </p>
        )}
      </div>
    </form>
  );
}
