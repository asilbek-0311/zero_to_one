import type { TableState } from "@/lib/admin/floor-state";
import type { AdminBookingStatus } from "@/lib/admin/types";

/**
 * Status colours (SPEC 6.3): free = white with grey border, arriving =
 * amber, seated = green, clearing = blue, late = red. Always shown with a
 * word as well, never colour alone.
 */
export const TABLE_STATE_CLASS: Record<TableState, string> = {
  free: "bg-surface border-line-strong",
  soon: "bg-warning-soft border-warning/70",
  booked: "bg-warning-soft border-warning/70 border-dashed",
  seated: "bg-success-soft border-success",
  clearing: "bg-clearing-soft border-clearing",
  late: "bg-alert-soft border-alert",
};

export const TABLE_STATE_DOT: Record<TableState, string> = {
  free: "bg-surface border-line-strong",
  soon: "bg-warning-soft border-warning",
  booked: "bg-warning-soft border-warning border-dashed",
  seated: "bg-success-soft border-success",
  clearing: "bg-clearing-soft border-clearing",
  late: "bg-alert-soft border-alert",
};

export type ChipTone = "neutral" | "success" | "warning" | "alert" | "clearing" | "quiet";

export const CHIP_TONE_CLASS: Record<ChipTone, string> = {
  neutral: "bg-tile text-ink",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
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

/** Shared button looks. Touch targets are at least 44px (SPEC 8). */
export const BUTTON = {
  primary:
    "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-plum px-4 text-base font-semibold text-white transition-[background-color,transform] duration-150 hover:bg-plum-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-muted/50",
  secondary:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-semibold text-ink transition-[background-color,border-color,transform] duration-150 hover:border-line-strong hover:bg-canvas active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
  outline:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-plum bg-surface px-4 text-sm font-semibold text-violet transition-[background-color,transform] duration-150 hover:bg-orchid-soft active:scale-[0.98]",
  danger:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line bg-surface px-3 text-sm font-semibold text-alert transition-[background-color,border-color,transform] duration-150 hover:border-alert/40 hover:bg-alert-soft active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50",
  ghost:
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-semibold text-muted transition-colors duration-150 hover:bg-tile hover:text-ink",
} as const;

export const INPUT =
  "min-h-11 w-full rounded-md border border-line bg-surface px-3 text-base text-ink outline-none transition-colors placeholder:text-muted/70 hover:border-line-strong focus-visible:border-plum";

export const LABEL = "flex flex-col gap-1.5 text-sm font-semibold text-ink";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}
