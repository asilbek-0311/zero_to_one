"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUTTON, INPUT, LABEL, NOTE, cx } from "@/components/admin/ui/styles";
import { createRestaurantAction } from "@/lib/platform/actions/restaurants";
import { createRestaurantSchema } from "@/lib/platform/schemas";
import { slugify } from "@/lib/platform/slug";
import { usePlatformAction } from "../ui/PlatformToast";
import { SlugField } from "../ui/SlugField";

/** Name -> slug follows the name until the slug is edited by hand. New restaurants start as drafts. */
export function CreateRestaurantForm() {
  const t = useTranslations("Platform.create");
  const router = useRouter();
  const { run, pending } = usePlatformAction();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [isDemo, setIsDemo] = useState(false);
  const [invalid, setInvalid] = useState(false);

  const effectiveSlug = slugTouched ? slug : slugify(name);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = createRestaurantSchema.safeParse({ name, slug: effectiveSlug, isDemo });
    setInvalid(!parsed.success);
    if (!parsed.success) return;
    run(() => createRestaurantAction(parsed.data), {
      success: t("created"),
      onDone: (data) => {
        if (data) router.push(`/platform/r/${data.id}`);
      },
    });
  };

  return (
    <form
      onSubmit={submit}
      aria-labelledby="create-restaurant"
      className="flex flex-col gap-5 rounded-xl bg-surface p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="create-restaurant" className="type-h2">
          {t("title")}
        </h2>
        <p className="text-[15px] leading-relaxed text-muted">{t("hint")}</p>
      </div>
      <label className={LABEL}>
        {t("name")}
        <input
          className={INPUT}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          required
          autoComplete="off"
        />
      </label>
      <SlugField
        value={effectiveSlug}
        onChange={(v) => {
          setSlugTouched(true);
          setSlug(v);
        }}
        onReset={slugTouched ? () => setSlugTouched(false) : undefined}
      />
      <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium">
        <input
          type="checkbox"
          checked={isDemo}
          onChange={(e) => setIsDemo(e.target.checked)}
          className="size-5 accent-coal"
        />
        {t("demo")}
      </label>
      {invalid && (
        <p role="alert" className={NOTE.alert}>
          {t("invalid")}
        </p>
      )}
      <button type="submit" disabled={pending || !name.trim()} className={cx(BUTTON.primary, "w-full")}>
        {pending ? t("creating") : t("submit")}
      </button>
    </form>
  );
}
