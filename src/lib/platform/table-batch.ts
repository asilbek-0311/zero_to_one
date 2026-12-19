/**
 * Quick table setup: "T1..T8, 2–4 seats" becomes rows of tables laid out on
 * the 0–1000 floor grid, after the tables that already exist, so the floor
 * screen shows them without overlap until a manager arranges them.
 */

export const GRID_STEP = 110;
export const GRID_ORIGIN = 20;
export const PER_ROW = 8;
const MAX_COORD = 1000 - 80;

export interface BatchInput {
  prefix: string;
  from: number;
  count: number;
}

export interface BatchCell {
  label: string;
  x: number;
  y: number;
}

export function batchLabels({ prefix, from, count }: BatchInput): string[] {
  return Array.from({ length: count }, (_, i) => `${prefix}${from + i}`);
}

export function layoutBatch(input: BatchInput, existingCount: number): BatchCell[] {
  return batchLabels(input).map((label, i) => {
    const slot = existingCount + i;
    return {
      label,
      x: Math.min(GRID_ORIGIN + (slot % PER_ROW) * GRID_STEP, MAX_COORD),
      y: Math.min(GRID_ORIGIN + Math.floor(slot / PER_ROW) * GRID_STEP, MAX_COORD),
    };
  });
}

/** One past the highest trailing number among the labels ("T7", "12" -> 13); 1 when there is none. */
export function nextTableNumber(labels: readonly string[]): number {
  const numbers = labels.map((l) => /(\d+)$/.exec(l)?.[1]).filter((n): n is string => n !== undefined).map(Number);
  return numbers.length === 0 ? 1 : Math.min(Math.max(...numbers) + 1, 999);
}
