import type { ReactNode } from "react";
import { MediaImage } from "../media/MediaImage";
import { TONE_CLASS, type ArtSpec } from "./cuisine-art";
import { Object3D } from "./Object3D";
import { Shape } from "./shapes";

interface ArtTileProps {
  art: ArtSpec;
  /** A real photo wins over the 3D object. */
  photoUrl?: string | null;
  /** `sizes` of the photo, and of the object when it is not given separately. */
  sizes: string;
  className?: string;
  /** Size and position of the object; defaults to centred at 78% of the width. */
  objectClassName?: string;
  shapeClassName?: string;
  eager?: boolean;
  small?: boolean;
  children?: ReactNode;
}

/**
 * A flat coloured tile with one flat shape and one 3D object, or the
 * restaurant's photo. Decorative: the name is always written next to it.
 */
export function ArtTile({
  art,
  photoUrl,
  sizes,
  className = "",
  objectClassName = "w-[78%]",
  shapeClassName = "-right-[12%] -bottom-[30%] h-[120%]",
  eager = false,
  small = false,
  children,
}: ArtTileProps) {
  const tone = TONE_CLASS[art.tone];
  return (
    <div className={`relative isolate overflow-hidden ${photoUrl ? "bg-tile-strong" : tone.tile} ${className}`}>
      {photoUrl ? (
        <MediaImage
          src={photoUrl}
          alt=""
          fill
          sizes={sizes}
          preload={eager}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          className="-z-10 object-cover"
        />
      ) : (
        <>
          <Shape name={art.shape} className={`absolute -z-10 ${tone.shape} ${shapeClassName}`} />
          <div className="absolute inset-0 -z-10 flex items-center justify-center">
            <Object3D
              name={art.object}
              sizes={sizes}
              eager={eager}
              small={small}
              className={`transition-transform duration-500 ease-out-expo group-hover:scale-[1.05] ${objectClassName}`}
            />
          </div>
        </>
      )}
      {children}
    </div>
  );
}
