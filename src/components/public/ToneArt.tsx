import type { ReactNode } from "react";
import { monogram, toneFor } from "@/lib/restaurants/presentation";

/**
 * The prototype's photo stand-in: a brand-tone panel with soft light circles
 * and the restaurant's initial. Used until restaurants upload photos.
 */
interface ToneArtProps {
  toneKey: string;
  name: string;
  className?: string;
  /** Size of the initial, as a Tailwind text class. */
  initialClassName?: string;
  children?: ReactNode;
}

const GLOW =
  "radial-gradient(circle at 78% 22%, rgb(250 247 240 / 0.14) 0 38%, transparent 38.5%), radial-gradient(circle at 12% 118%, rgb(250 247 240 / 0.10) 0 45%, transparent 45.5%)";

export function ToneArt({ toneKey, name, className = "", initialClassName = "text-7xl", children }: ToneArtProps) {
  return (
    <div className={`relative isolate overflow-hidden ${toneFor(toneKey)} ${className}`} style={{ backgroundImage: GLOW }}>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-[8%] -bottom-[0.18em] tracking-tight leading-none font-semibold text-white/25 select-none ${initialClassName}`}
      >
        {monogram(name)}
      </span>
      {children}
    </div>
  );
}
