import { Object3D } from "@/components/art/Object3D";
import type { ObjectName } from "@/components/art/objects";
import { Shape, type ShapeName } from "@/components/art/shapes";

interface Cell {
  /** "pill" spans two columns; the rest are one square. */
  shape: ShapeName | "pill";
  color: string;
  object?: ObjectName;
  /** Object width relative to the cell; more than 100% lets it step out of the shape. */
  size?: string;
}

const CELLS: Cell[] = [
  { shape: "circle", color: "text-white" },
  { shape: "pill", color: "bg-art-violet", object: "table", size: "w-[112%]" },
  { shape: "star", color: "text-orchid" },
  { shape: "pentagon", color: "text-art-violet", object: "teapot", size: "w-[118%]" },
  { shape: "circle", color: "text-art-blue", object: "khinkali", size: "w-[116%]" },
  { shape: "pill", color: "bg-art-teal", object: "plov", size: "w-[68%]" },
  { shape: "pill", color: "bg-orchid", object: "shashlik", size: "w-[76%]" },
  { shape: "clover", color: "text-white" },
  { shape: "circle", color: "text-art-violet", object: "pasta", size: "w-[112%]" },
];

/**
 * The opening picture: the reference's wall of shapes, with the evening on it
 * (a table for two and dishes from Tashkent's kitchens).
 */
export function HeroMosaic({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`grid grid-cols-4 gap-[3%] ${className}`}>
      {CELLS.map((cell, i) => (
        <div
          key={i}
          className={`relative flex animate-rise items-center justify-center ${cell.shape === "pill" ? `col-span-2 rounded-full ${cell.color}` : "aspect-square"}`}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          {cell.shape !== "pill" && <Shape name={cell.shape} className={`absolute inset-0 size-full ${cell.color}`} />}
          {cell.object && (
            <Object3D name={cell.object} eager small sizes="(min-width: 1024px) 320px, 46vw" className={`relative max-w-none shrink-0 ${cell.size}`} />
          )}
        </div>
      ))}
    </div>
  );
}
