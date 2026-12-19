import Image from "next/image";
import { OBJECTS, type ObjectName } from "./objects";

interface Object3DProps {
  name: ObjectName;
  /** Rendered width hint for the image optimizer. */
  sizes: string;
  className?: string;
  /** Above the fold: load straight away. */
  eager?: boolean;
  /** Text alternative; leave empty when the words next to it say the same. */
  alt?: string;
}

/** A 3D object with its soft shadow. Size it with width or height only, so it never distorts. */
export function Object3D({ name, sizes, className = "", eager = false, alt = "" }: Object3DProps) {
  return (
    <Image
      src={OBJECTS[name]}
      alt={alt}
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      draggable={false}
      className={`pointer-events-none h-auto object-contain drop-shadow-object select-none ${className}`}
    />
  );
}
