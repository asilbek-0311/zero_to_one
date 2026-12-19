import type { FloorBooking } from "./types";

/** Layout maths for the floor timeline (one row per table, bars over the day). */

const HOUR = 3_600_000;

export interface TimeWindow {
  start: number;
  end: number;
}

export interface TimelineBar {
  booking: FloorBooking;
  /** Percent from the window's left edge. */
  left: number;
  /** Percent of the window's width, at least a sliver so it stays tappable. */
  width: number;
  clippedStart: boolean;
  clippedEnd: boolean;
}

const MIN_BAR_PERCENT = 1.5;

export function percentOf(window: TimeWindow, t: number): number {
  const span = window.end - window.start;
  if (span <= 0) return 0;
  return Math.min(100, Math.max(0, ((t - window.start) / span) * 100));
}

/** Bars for bookings that overlap the window, in start order. */
export function layoutBars(bookings: readonly FloorBooking[], window: TimeWindow): TimelineBar[] {
  return bookings
    .filter((b) => b.startsAt < window.end && b.endsAt > window.start)
    .toSorted((a, b) => a.startsAt - b.startsAt)
    .map((booking) => {
      const left = percentOf(window, booking.startsAt);
      const right = percentOf(window, booking.endsAt);
      return {
        booking,
        left,
        width: Math.max(MIN_BAR_PERCENT, right - left),
        clippedStart: booking.startsAt < window.start,
        clippedEnd: booking.endsAt > window.end,
      };
    });
}

/** Every whole hour inside the window. */
export function hourTicks(window: TimeWindow): number[] {
  const ticks: number[] = [];
  for (let t = Math.ceil(window.start / HOUR) * HOUR; t <= window.end; t += HOUR) ticks.push(t);
  return ticks;
}

/**
 * The visible part of the day: opening hours when known, stretched to
 * include every booking shown, rounded out to whole hours.
 */
export function dayWindow(opening: TimeWindow | null, bookings: readonly FloorBooking[], fallback: TimeWindow): TimeWindow {
  const base = opening ?? fallback;
  let start = base.start;
  let end = base.end;
  for (const b of bookings) {
    if (b.startsAt < start && b.endsAt > fallback.start) start = Math.max(b.startsAt, fallback.start);
    if (b.endsAt > end) end = b.endsAt;
  }
  return { start: Math.floor(start / HOUR) * HOUR, end: Math.ceil(end / HOUR) * HOUR };
}

/** Snap an instant onto the scrubber grid. */
export function snapTo(t: number, stepMinutes: number): number {
  const step = stepMinutes * 60_000;
  return Math.round(t / step) * step;
}
