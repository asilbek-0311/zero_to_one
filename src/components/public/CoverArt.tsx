import type { ReactNode } from "react";
import { MediaImage } from "../media/MediaImage";
import { ToneArt } from "./ToneArt";

interface CoverArtProps {
  coverUrl: string | null;
  toneKey: string;
  name: string;
  /** `sizes` for the responsive cover image. */
  sizes: string;
  className?: string;
  initialClassName?: string;
  /** Preload the image (above-the-fold hero only). */
  preload?: boolean;
  /** Darken the photo so overlaid text stays readable. */
  scrim?: boolean;
  children?: ReactNode;
}

const SCRIM = "linear-gradient(180deg, rgb(12 43 34 / 0.35) 0%, rgb(12 43 34 / 0.05) 35%, rgb(12 43 34 / 0.78) 100%)";

/**
 * The branch cover photo when there is one, else the brand-tone stand-in.
 * The photo is decorative here (the name is always next to it), so alt="".
 */
export function CoverArt({ coverUrl, toneKey, name, sizes, className = "", initialClassName, preload = false, scrim = false, children }: CoverArtProps) {
  if (!coverUrl) {
    return (
      <ToneArt toneKey={toneKey} name={name} className={className} initialClassName={initialClassName}>
        {children}
      </ToneArt>
    );
  }
  return (
    <div className={`relative isolate overflow-hidden bg-green-950 ${className}`}>
      <MediaImage
        src={coverUrl}
        alt=""
        fill
        sizes={sizes}
        preload={preload}
        loading={preload ? "eager" : "lazy"}
        fetchPriority={preload ? "high" : undefined}
        className="-z-10 object-cover"
      />
      {scrim && <div aria-hidden="true" className="absolute inset-0 -z-10" style={{ backgroundImage: SCRIM }} />}
      {children}
    </div>
  );
}
