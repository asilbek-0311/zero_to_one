/**
 * Flat shapes from the reference screen: a soft four-point star, a clover, a
 * rounded pentagon and a circle. Decorative only, always one flat colour.
 */

/** Closed path through a polar outline, in a 100 × 100 box. */
function polar(radius: (angle: number) => number, steps = 120): string {
  const points = Array.from({ length: steps }, (_, i) => {
    const a = (2 * Math.PI * i) / steps;
    const r = radius(a);
    return `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  });
  return `M${points.join("L")}Z`;
}

const PATHS = {
  circle: polar(() => 50),
  star: polar((a) => 21 + 37 * Math.abs(Math.sin(2 * a)) ** 2.6),
  clover: polar((a) => 34 + 16 * Math.abs(Math.sin(2 * a)) ** 0.8),
  pentagon: polar((a) => 45 + 3.4 * Math.cos(5 * (a + Math.PI / 2))),
} as const;

export type ShapeName = keyof typeof PATHS;

export function Shape({ name, className = "" }: { name: ShapeName; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={className} fill="currentColor">
      <path d={PATHS[name]} />
    </svg>
  );
}
