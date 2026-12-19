import type { TableState } from "@/lib/admin/floor-state";
import type { FloorTable } from "@/lib/admin/types";

const CHAIR_CLASS: Record<TableState, string> = {
  free: "bg-tile-strong",
  booked: "bg-line-strong",
  soon: "bg-orchid",
  seated: "bg-art-violet",
  clearing: "bg-clearing/30",
  late: "bg-alert-dot",
};

/** Most chairs that still read as chairs around one table. */
const MAX_CHAIRS = 12;

/** Chair positions for a straight table: both long sides first, then one at each end from six seats up. */
function straightChairs(seats: number, wide: boolean): { x: number; y: number; flat: boolean }[] {
  const ends = seats >= 6 ? 2 : 0;
  const first = Math.ceil((seats - ends) / 2);
  const second = seats - ends - first;
  const side = (count: number, far: boolean) =>
    Array.from({ length: count }, (_, i) => {
      const along = ((i + 0.5) / count) * 100;
      const across = far ? 100 : 0;
      return wide ? { x: along, y: across, flat: true } : { x: across, y: along, flat: false };
    });
  const tips = ends ? [0, 100].map((v) => (wide ? { x: v, y: 50, flat: false } : { x: 50, y: v, flat: true })) : [];
  return [...side(first, false), ...side(second, true), ...tips];
}

/**
 * Chairs peeking out from under a table, as many as it seats, so the plan
 * looks like the room. Decorative; the number is also in the label.
 */
export function Chairs({ table, state }: { table: FloorTable; state: TableState }) {
  const seats = Math.min(Math.max(table.seatsMax, 1), MAX_CHAIRS);
  const color = CHAIR_CLASS[state];

  if (table.shape === "round") {
    return (
      <span aria-hidden="true" className="absolute inset-0">
        {Array.from({ length: seats }, (_, i) => (
          <span key={i} className="absolute inset-0" style={{ transform: `rotate(${(360 / seats) * i}deg)` }}>
            <span className={`absolute top-0 left-1/2 h-[17%] w-[30%] -translate-x-1/2 -translate-y-[58%] rounded-[40%] ${color}`} />
          </span>
        ))}
      </span>
    );
  }

  return (
    <span aria-hidden="true" className="absolute inset-0">
      {straightChairs(seats, table.w >= table.h).map(({ x, y, flat }, i) => (
        <span
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-[6px] ${flat ? "h-[22%] w-[24%]" : "h-[30%] w-[18%]"} ${color}`}
          style={{ left: `${x}%`, top: `${y}%` }}
        />
      ))}
    </span>
  );
}
