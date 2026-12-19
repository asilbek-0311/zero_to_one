"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BUTTON, INPUT, LABEL, cx } from "@/components/admin/ui/styles";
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
      className="flex flex-col gap-4 rounded-lg border border-hairline bg-surface p-5 shadow-[0_10px_30px_rgba(20,33,28,0.05)]"
    >
      <div className="flex flex-col gap-1">
        <h2 id="create-restaurant" className="text-lg font-bold">
          {t("title")}
        </h2>
        <p className="text-sm leading-relaxed text-muted">{t("hint")}</p>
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
          className="size-5 accent-green-800"
        />
        {t("demo")}
      </label>
      {invalid && (
        <p role="alert" className="rounded-md bg-alert-soft px-3 py-2 text-sm font-medium text-alert">
          {t("invalid")}
        </p>
      )}
      <button type="submit" disabled={pending || !name.trim()} className={cx(BUTTON.primary, "w-full")}>
        {pending ? t("creating") : t("submit")}
      </button>
    </form>
  );
}
