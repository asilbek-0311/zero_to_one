import type { FloorRules } from "./types";

const MINUTE = 60_000;
const FALLBACK_DURATION_MINUTES = 120;

/** Same rules as durationForParty in src/lib/booking-settings.ts, without zod (client-safe). */
export function partyDuration(durationByParty: Record<string, number>, party: number): number {
  for (const [key, minutes] of Object.entries(durationByParty)) {
    const open = /^(\d+)\+$/.exec(key);
    if (open && party >= Number(open[1])) return minutes;
    const range = /^(\d+)-(\d+)$/.exec(key);
    if (range && party >= Number(range[1]) && party <= Number(range[2])) return minutes;
  }
  return FALLBACK_DURATION_MINUTES;
}

/**
 * Walk-in visit length: the normal length for the party, shortened so the
 * table (plus buffer) is free again for its next booking, but never below
 * `walkInMinMinutes`. When even the minimum collides, the database
 * constraint rejects the walk-in and the host picks another table.
 */
export function walkInDuration(params: {
  rules: FloorRules;
  party: number;
  now: number;
  nextStart: number | null;
}): number {
  const { rules, party, now, nextStart } = params;
  const full = Math.max(partyDuration(rules.durationByParty, party), rules.walkInMinMinutes);
  if (nextStart === null) return full;
  const room = Math.floor((nextStart - now) / MINUTE) - rules.bufferMinutes;
  return Math.max(rules.walkInMinMinutes, Math.min(full, room));
}

/** Whether a walk-in of the minimum length fits before `nextStart`. */
export function walkInFits(rules: FloorRules, now: number, nextStart: number | null): boolean {
  if (nextStart === null) return true;
  return now + (rules.walkInMinMinutes + rules.bufferMinutes) * MINUTE <= nextStart;
}
