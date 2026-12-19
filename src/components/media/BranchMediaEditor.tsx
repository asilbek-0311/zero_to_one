"use client";

import { ArrowLeft, ArrowRight, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { BUTTON, NOTE, cx } from "@/components/admin/ui/styles";
import { removeImage, reorderPhotos } from "@/lib/media/actions";
import { MAX_PHOTOS, mediaKeyFromUrl, type ImageKind, type MediaResult } from "@/lib/media/rules";
import { ImageUploader, type UploadErrorCode } from "./ImageUploader";
import { MediaImage } from "./MediaImage";

/**
 * Cover, gallery, menu image and (for owners and platform admins) the
 * restaurant logo of one branch. Changes are saved immediately; the page
 * refreshes from the server afterwards.
 */

export interface BranchMedia {
  coverUrl: string | null;
  menuUrl: string | null;
  photos: string[];
  logoUrl: string | null;
}

interface BranchMediaEditorProps {
  branchId: string;
  branchName: string;
  media: BranchMedia;
  canEditLogo: boolean;
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-5 first:border-0 first:pt-0">
      <div className="flex flex-col gap-0.5">
        <h3 className="type-h3">{title}</h3>
        {hint && <p className="text-sm leading-relaxed text-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function move<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function BranchMediaEditor({ branchId, branchName, media, canEditLogo }: BranchMediaEditorProps) {
  const t = useTranslations("Admin.media");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<UploadErrorCode | null>(null);

  const run = (action: () => Promise<MediaResult>) =>
    startTransition(async () => {
      setError(null);
      let result: MediaResult;
      try {
        result = await action();
      } catch {
        result = { ok: false, error: "unknown" };
      }
      if (!result.ok) setError(result.error);
      else router.refresh();
    });

  const remove = (kind: ImageKind, url: string) => {
    if (window.confirm(t("confirmRemove"))) run(() => removeImage({ branchId, kind, url }));
  };

  const reorder = (from: number, to: number) => run(() => reorderPhotos({ branchId, photos: move(media.photos, from, to) }));
  const full = media.photos.length >= MAX_PHOTOS;

  const single = (kind: Exclude<ImageKind, "photo">, url: string | null, aspect: string, alt: string) => (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,240px)_1fr] sm:items-start">
      <div className={cx("relative overflow-hidden rounded-md bg-tile", aspect)}>
        {url ? (
          <MediaImage src={url} alt={alt} fill sizes="240px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-sm text-muted">{t("empty")}</span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <ImageUploader branchId={branchId} kind={kind} label={url ? t("replace") : t("upload")} disabled={pending} />
        {url && (
          <button type="button" className={cx(BUTTON.danger, "self-start")} disabled={pending} onClick={() => remove(kind, url)}>
            {t("remove")}
          </button>
        )}
      </div>
    </div>
  );

  const menuIsImage = mediaKeyFromUrl(media.menuUrl) !== null;

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p role="alert" className={NOTE.alert}>
          {t(`error.${error}`)}
        </p>
      )}

      <Block title={t("cover")} hint={t("coverHint")}>
        {single("cover", media.coverUrl, "aspect-[16/9]", t("coverAlt", { name: branchName }))}
      </Block>

      <Block title={t("photos")} hint={t("photosHint", { count: media.photos.length, max: MAX_PHOTOS })}>
        {media.photos.length > 0 && (
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {media.photos.map((url, i) => (
              <li key={url} className="flex flex-col gap-1.5">
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-tile">
                  <MediaImage
                    src={url}
                    alt={t("photoAlt", { name: branchName, n: i + 1 })}
                    fill
                    sizes="(min-width: 1024px) 200px, 45vw"
                    className="object-cover"
                  />
                  <span className="absolute top-2 left-2 flex size-7 items-center justify-center rounded-full bg-plum text-[13px] font-bold text-white tabular-nums">
                    {i + 1}
                  </span>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className={cx(BUTTON.secondary, "min-h-11 flex-1 px-2")}
                    disabled={pending || i === 0}
                    onClick={() => reorder(i, i - 1)}
                    aria-label={t("moveEarlier", { n: i + 1 })}
                  >
                    <ArrowLeft aria-hidden size={18} strokeWidth={2.4} />
                  </button>
                  <button
                    type="button"
                    className={cx(BUTTON.secondary, "min-h-11 flex-1 px-2")}
                    disabled={pending || i === media.photos.length - 1}
                    onClick={() => reorder(i, i + 1)}
                    aria-label={t("moveLater", { n: i + 1 })}
                  >
                    <ArrowRight aria-hidden size={18} strokeWidth={2.4} />
                  </button>
                  <button
                    type="button"
                    className={cx(BUTTON.danger, "min-h-11 px-2")}
                    disabled={pending}
                    onClick={() => remove("photo", url)}
                    aria-label={t("removePhoto", { n: i + 1 })}
                  >
                    <Trash2 aria-hidden size={18} strokeWidth={2.2} />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        )}
        <ImageUploader
          branchId={branchId}
          kind="photo"
          multiple
          label={full ? t("photosFull") : t("addPhotos")}
          disabled={pending || full}
        />
      </Block>

      <Block title={t("menu")} hint={t("menuHint")}>
        {media.menuUrl && !menuIsImage ? (
          <div className="flex flex-col gap-2">
            <a href={media.menuUrl} target="_blank" rel="noreferrer" className="truncate text-sm font-semibold text-violet underline">
              {media.menuUrl}
            </a>
            <ImageUploader branchId={branchId} kind="menu" label={t("replace")} disabled={pending} />
          </div>
        ) : (
          single("menu", media.menuUrl, "aspect-[3/4]", t("menuAlt", { name: branchName }))
        )}
      </Block>

      {canEditLogo && (
        <Block title={t("logo")} hint={t("logoHint")}>
          {single("logo", media.logoUrl, "aspect-square max-w-40", t("logoAlt", { name: branchName }))}
        </Block>
      )}
    </div>
  );
}
