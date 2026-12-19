"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MediaImage } from "@/components/media/MediaImage";

export interface GalleryLabels {
  title: string;
  /** "{n}" is replaced with the 1-based photo number. */
  open: string;
  photoAlt: string;
  dialog: string;
  close: string;
  prev: string;
  next: string;
  /** "{n} / {total}". */
  counter: string;
}

interface PhotoGalleryProps {
  photos: string[];
  labels: GalleryLabels;
}

const fill = (template: string, n: number, total: number) =>
  template.replaceAll("{n}", String(n)).replaceAll("{total}", String(total));

/**
 * Photo strip with a lightbox. The lightbox is a native modal <dialog>:
 * focus moves in and back, Esc closes it, arrow keys page through.
 */
export function PhotoGallery({ photos, labels }: PhotoGalleryProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const total = photos.length;

  const show = (i: number) => {
    setIndex(i);
    dialogRef.current?.showModal();
  };
  const step = useCallback((delta: number) => setIndex((i) => (i === null ? i : (i + delta + total) % total)), [total]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    const onClose = () => setIndex(null);
    dialog.addEventListener("keydown", onKey);
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener("keydown", onKey);
      dialog.removeEventListener("close", onClose);
    };
  }, [step]);

  if (total === 0) return null;

  return (
    <section aria-labelledby="gallery-title" className="flex flex-col gap-3">
      <h2 id="gallery-title" className="font-display text-3xl leading-none font-semibold text-green-950">
        {labels.title}
      </h2>
      <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
        {photos.map((url, i) => (
          <li
            key={url}
            className={`w-[72%] shrink-0 snap-start sm:w-[45%] md:w-auto ${i === 0 && total > 2 ? "md:col-span-2 md:row-span-2" : ""}`}
          >
            <button
              type="button"
              onClick={() => show(i)}
              aria-label={fill(labels.open, i + 1, total)}
              className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[16px] bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-800 md:h-full"
            >
              <MediaImage
                src={url}
                alt={fill(labels.photoAlt, i + 1, total)}
                fill
                sizes={i === 0 && total > 2 ? "(min-width: 1024px) 520px, (min-width: 768px) 66vw, 72vw" : "(min-width: 1024px) 260px, (min-width: 768px) 33vw, 72vw"}
                className="object-cover transition-transform duration-500 ease-out-expo group-hover:scale-[1.03]"
              />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        aria-label={labels.dialog}
        className="m-auto h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-ink/90"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogRef.current?.close();
        }}
      >
        {index !== null && (
          <div className="flex h-full flex-col items-center justify-center gap-4 p-4 md:p-10" onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}>
            <div className="relative h-[75dvh] w-full max-w-5xl">
              <MediaImage
                src={photos[index]}
                alt={fill(labels.photoAlt, index + 1, total)}
                fill
                sizes="100vw"
                loading="eager"
                className="object-contain"
              />
            </div>
            <div className="flex items-center gap-3 text-ivory">
              {total > 1 && (
                <button type="button" onClick={() => step(-1)} aria-label={labels.prev} className="flex size-12 items-center justify-center rounded-full bg-ivory/15 text-xl hover:bg-ivory/25 focus-visible:outline-2 focus-visible:outline-ivory">
                  ←
                </button>
              )}
              <span className="min-w-16 text-center text-sm tabular" aria-live="polite">
                {fill(labels.counter, index + 1, total)}
              </span>
              {total > 1 && (
                <button type="button" onClick={() => step(1)} aria-label={labels.next} className="flex size-12 items-center justify-center rounded-full bg-ivory/15 text-xl hover:bg-ivory/25 focus-visible:outline-2 focus-visible:outline-ivory">
                  →
                </button>
              )}
              <button type="button" onClick={() => dialogRef.current?.close()} className="ml-2 flex h-12 items-center rounded-full bg-ivory px-5 text-sm font-semibold text-ink hover:bg-ivory/90 focus-visible:outline-2 focus-visible:outline-ivory" autoFocus>
                {labels.close}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
