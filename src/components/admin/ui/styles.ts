import type { TableState } from "@/lib/admin/floor-state";
import type { AdminBookingStatus } from "@/lib/admin/types";

/**
 * Status looks (SPEC 6.3, docs/DESIGN.md): free = white, booked later = pale,
 * arriving = soft orchid, seated = plum (a fact), clearing = blue, late = hot
 * pink edge. Always shown with a word as well, never colour alone.
 */
export const TABLE_STATE_CLASS: Record<TableState, string> = {
  free: "bg-surface border-line-strong text-ink",
  booked: "bg-tile border-line-strong text-ink",
  soon: "bg-orchid-soft border-orchid text-ink",
  seated: "bg-plum border-plum text-white",
  clearing: "bg-clearing-soft border-clearing/45 text-ink",
  late: "bg-alert-soft border-alert-dot text-ink",
};

export const TABLE_STATE_DOT = TABLE_STATE_CLASS;

export type ChipTone = "neutral" | "success" | "warning" | "alert" | "clearing" | "quiet";

export const CHIP_TONE_CLASS: Record<ChipTone, string> = {
  neutral: "bg-tile text-ink",
  success: "bg-plum text-white",
  warning: "bg-orchid-soft text-ink",
  alert: "bg-alert-soft text-alert",
  clearing: "bg-clearing-soft text-clearing",
  quiet: "bg-tile text-muted",
};

export const STATUS_TONE: Record<AdminBookingStatus, ChipTone> = {
  pending: "quiet",
  requested: "warning",
  confirmed: "neutral",
  declined: "quiet",
  seated: "success",
  clearing: "clearing",
  completed: "quiet",
  cancelled: "quiet",
  no_show: "alert",
  expired: "quiet",
};

const button =
  "inline-flex items-center justify-center gap-2 rounded-md font-semibold whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:shrink-0";

/** Shared button looks. Touch targets are at least 44px (SPEC 8). */
export const BUTTON = {
  primary: `${button} min-h-13 bg-plum px-5 text-base font-bold text-white hover:bg-plum-deep`,
  accent: `${button} min-h-11 bg-orchid px-4 text-sm font-bold text-ink hover:bg-orchid-hi`,
  secondary: `${button} min-h-11 bg-tile px-4 text-sm text-ink hover:bg-tile-strong`,
  /** The same quiet button on the lilac page instead of a white card. */
  white: `${button} min-h-11 bg-surface px-4 text-sm text-ink hover:bg-tile-strong`,
  outline: `${button} min-h-11 bg-orchid-soft px-4 text-sm text-ink hover:bg-orchid-hi`,
  danger: `${button} min-h-11 bg-tile px-4 text-sm text-alert hover:bg-alert-soft`,
  /** A danger button after the first tap, waiting for the second. */
  armed: `${button} min-h-11 bg-alert px-4 text-sm text-white`,
  ghost: `${button} min-h-11 px-3 text-sm text-muted hover:bg-tile hover:text-ink`,
} as const;

const input =
  "min-h-12 w-full rounded-md px-4 text-base font-medium text-ink outline-none transition-[background-color,box-shadow] placeholder:font-normal placeholder:text-muted focus-visible:shadow-[inset_0_0_0_2px_var(--color-plum)]";

/** Inputs are pale on white cards, and white on the lilac page. */
export const INPUT = `${input} bg-tile hover:bg-tile-strong focus-visible:bg-surface`;
export const INPUT_ON_PAGE = `${input} bg-surface`;

/** Added to an input that did not pass validation. */
export const INVALID = "shadow-[inset_0_0_0_2px_var(--color-alert-dot)]";

export const LABEL = "flex flex-col gap-2 text-sm font-semibold text-ink";

/** A pill switch between two or three views. */
export const SEGMENT = {
  track: "flex rounded-full bg-tile p-1",
  trackOnPage: "flex rounded-full bg-surface p-1",
  item: "flex min-h-10 items-center justify-center rounded-full text-sm font-semibold whitespace-nowrap transition-colors",
  on: "bg-plum text-white",
  off: "text-ink-2 hover:text-ink",
} as const;

/** Messages inside panels and forms. */
export const NOTE = {
  info: "rounded-md bg-tile px-4 py-3 text-[15px] leading-relaxed text-ink-2",
  strong: "rounded-md bg-orchid-soft px-4 py-3 text-[15px] leading-snug font-semibold text-ink",
  alert: "rounded-md bg-alert-soft px-4 py-3 text-[15px] leading-snug font-semibold text-alert",
} as const;

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
