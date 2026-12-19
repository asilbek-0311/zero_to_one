import { Object3D } from "@/components/art/Object3D";
import type { ObjectName } from "@/components/art/objects";
import { Shape, type ShapeName } from "@/components/art/shapes";
import { Steam } from "@/components/art/Steam";

interface Cell {
  /** "pill" spans two columns; the rest are one square. */
  shape: ShapeName | "pill";
  color: string;
  object?: ObjectName;
  /** Object width relative to the cell; more than 100% lets it step out of the shape. */
  size?: string;
}

const CELLS: Cell[] = [
  { shape: "circle", color: "text-art-teal", object: "croissant", size: "w-[114%]" },
  { shape: "pill", color: "bg-art-sage", object: "table", size: "w-[112%]" },
  { shape: "star", color: "text-lime", object: "cake", size: "w-[92%]" },
  { shape: "pentagon", color: "text-art-wood", object: "teapot", size: "w-[118%]" },
  { shape: "circle", color: "text-art-sage", object: "khinkali", size: "w-[116%]" },
  { shape: "pill", color: "bg-art-teal", object: "plov", size: "w-[68%]" },
  { shape: "pill", color: "bg-lime", object: "shashlik", size: "w-[76%]" },
  { shape: "clover", color: "text-art-sage", object: "borscht", size: "w-[96%]" },
  { shape: "circle", color: "text-art-wood", object: "pasta", size: "w-[112%]" },
];

const PLOV = CELLS.findIndex((cell) => cell.object === "plov");

/**
 * Phones show one row, or two when the screen is tall enough, so the whole
 * search form fits above the menu bar on the first screen.
 */
const rowClass = (index: number) =>
  index >= 6 ? "max-sm:hidden" : index >= 3 ? "max-sm:[@media(max-height:719px)]:hidden" : "";

/**
 * The opening picture: the reference's wall of shapes, with the evening on it
 * (a table for two and dishes from Tashkent's kitchens).
 */
export function HeroMosaic({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`relative grid grid-cols-4 gap-[3%] ${className}`}>
      {CELLS.map((cell, i) => (
        <div
          key={i}
          className={`relative flex animate-rise items-center justify-center ${cell.shape === "pill" ? `col-span-2 rounded-full ${cell.color}` : "aspect-square"} ${rowClass(i)}`}
          style={{ animationDelay: `${i * 60}ms` }}
        >
          {cell.shape !== "pill" && <Shape name={cell.shape} className={`absolute inset-0 size-full ${cell.color}`} />}
          {cell.object && (
            <Object3D name={cell.object} eager small sizes="(min-width: 1024px) 320px, 46vw" className={`relative max-w-none shrink-0 ${cell.size}`} />
          )}
        </div>
      ))}
      {/* Over the plov. Outside its cell, because the cell's entrance animation would cut off the blending. */}
      <div className={`absolute inset-0 col-span-2 col-start-3 row-start-2 ${rowClass(PLOV)}`}>
        <Steam className="absolute bottom-[87.5%] left-1/2 w-[81%] -translate-x-1/2" />
      </div>
    </div>
  );
}
