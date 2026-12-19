"use client";

import { ImagePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useId, useState, type DragEvent } from "react";
import { cx } from "@/components/admin/ui/styles";
import { attachImage, requestImageUpload } from "@/lib/media/actions";
import { ImageDecodeError, prepareImage, putWithProgress } from "@/lib/media/resize";
import { checkImage, type ImageKind, type MediaErrorCode } from "@/lib/media/rules";

/**
 * Drag-and-drop or pick image files; each one is resized in the browser
 * (long edge 2000px, WebP), uploaded straight to storage with a presigned
 * PUT, then attached to the branch. Strings come from "Admin.media", which
 * both the staff app and /platform load.
 */

/** Decoding a huge original can exhaust memory on phones; nobody needs more. */
const MAX_SOURCE_BYTES = 40 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif";

export type UploadErrorCode = MediaErrorCode | "type" | "size" | "decode" | "upload";

interface Job {
  id: string;
  name: string;
  progress: number;
  error: UploadErrorCode | null;
}

interface ImageUploaderProps {
  branchId: string;
  kind: ImageKind;
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  onUploaded?: (url: string) => void;
}

async function uploadOne(
  branchId: string,
  kind: ImageKind,
  file: File,
  onProgress: (fraction: number) => void,
): Promise<{ url: string } | { error: UploadErrorCode }> {
  if (!file.type.startsWith("image/")) return { error: "type" };
  if (file.size > MAX_SOURCE_BYTES) return { error: "size" };
  let blob: Blob;
  try {
    blob = await prepareImage(file);
  } catch (error) {
    return { error: error instanceof ImageDecodeError ? "decode" : "unknown" };
  }
  const check = checkImage(blob.type, blob.size);
  if (!check.ok) return { error: check.error };

  const ticket = await requestImageUpload({ branchId, kind, contentType: check.contentType, size: blob.size });
  if (!ticket.ok || !ticket.data) return { error: ticket.ok ? "unknown" : ticket.error };
  const uploaded = await putWithProgress(ticket.data.url, blob, ticket.data.headers, onProgress);
  if (!uploaded) return { error: "upload" };
  const attached = await attachImage({ branchId, kind, key: ticket.data.key });
  if (!attached.ok || !attached.data) return { error: attached.ok ? "unknown" : attached.error };
  return { url: attached.data.url };
}

export function ImageUploader({ branchId, kind, label, multiple = false, disabled = false, className, onUploaded }: ImageUploaderProps) {
  const t = useTranslations("Admin.media");
  const router = useRouter();
  const inputId = useId();
  const hintId = useId();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [dragging, setDragging] = useState(false);
  const busy = jobs.some((j) => j.error === null && j.progress < 1);
  const inactive = disabled || busy;

  const update = (id: string, patch: Partial<Job>) =>
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...patch } : j)));

  const start = async (files: File[]) => {
    const picked = multiple ? files : files.slice(0, 1);
    if (picked.length === 0 || inactive) return;
    const queued = picked.map((f) => ({ id: crypto.randomUUID(), name: f.name, progress: 0, error: null }));
    setJobs(queued);
    let anyDone = false;
    for (const [i, file] of picked.entries()) {
      const id = queued[i].id;
      let result: { url: string } | { error: UploadErrorCode };
      try {
        result = await uploadOne(branchId, kind, file, (p) => update(id, { progress: Math.min(p, 0.99) }));
      } catch {
        result = { error: "unknown" };
      }
      if ("error" in result) {
        update(id, { error: result.error });
        // Stop at the photo limit; other errors only affect their own file.
        if (result.error === "too_many" || result.error === "forbidden") break;
      } else {
        anyDone = true;
        update(id, { progress: 1 });
        onUploaded?.(result.url);
      }
    }
    if (anyDone) router.refresh();
    setJobs((list) => list.filter((j) => j.error !== null));
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    void start([...event.dataTransfer.files]);
  };

  return (
    <div className={cx("flex flex-col gap-2", className)}>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!inactive) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cx(
          "flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-4 py-5 text-center transition-[background-color] duration-150",
          "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet",
          dragging ? "bg-orchid" : "bg-orchid-note hover:bg-orchid-soft",
          inactive && "cursor-not-allowed opacity-60",
        )}
      >
        <ImagePlus aria-hidden size={24} strokeWidth={2.1} className="mb-1" />
        <span className="text-[15px] font-semibold">{busy ? t("uploading") : label}</span>
        <span id={hintId} className="text-sm text-muted">
          {t("hint")}
        </span>
        <input
          id={inputId}
          type="file"
          accept={ACCEPT}
          multiple={multiple}
          disabled={inactive}
          aria-describedby={hintId}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void start(files);
          }}
        />
      </label>

      {jobs.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-live="polite">
          {jobs.map((job) => (
            <li key={job.id} className="flex flex-col gap-1.5 text-sm">
              <span className="flex justify-between gap-2">
                <span className="truncate font-medium">{job.name}</span>
                {job.error === null && <span className="text-muted tabular-nums">{Math.round(job.progress * 100)}%</span>}
              </span>
              {job.error === null ? (
                <span className="h-2 overflow-hidden rounded-full bg-tile" aria-hidden>
                  <span
                    className="block h-full origin-left rounded-full bg-plum transition-transform duration-200"
                    style={{ transform: `scaleX(${job.progress})` }}
                  />
                </span>
              ) : (
                <span role="alert" className="font-medium text-alert">
                  {t(`error.${job.error}`)}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
