/**
 * Shared looks for the guest site. Touch targets are 44px or more.
 * Orchid buttons appear once per screen, on the main step.
 */
const base =
  "inline-flex items-center gap-2.5 rounded-field font-bold whitespace-nowrap transition-[background-color,color,transform] duration-150 active:scale-[0.98] [&_svg]:shrink-0 disabled:pointer-events-none disabled:opacity-60";

export const BTN = {
  primary: `${base} justify-center min-h-14 bg-plum px-6 text-base text-white hover:bg-plum-deep`,
  /** Full-width main step: words on the left, a round orchid badge on the right. */
  wide: `${base} min-h-16 w-full justify-between bg-plum pr-2.5 pl-5 text-left text-base leading-tight whitespace-normal! text-white sm:pl-6 sm:text-[17px] hover:bg-plum-deep`,
  accent: `${base} justify-center min-h-14 bg-orchid px-6 text-base text-ink hover:bg-orchid-hi`,
  soft: `${base} justify-center min-h-12 bg-tile px-5 text-[15px] text-ink hover:bg-tile-strong`,
  white: `${base} justify-center min-h-12 bg-surface px-5 text-[15px] text-ink hover:bg-tile`,
} as const;

/** Round-ended chip: filters, features, branches. */
export const PILL = {
  base: "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150",
  on: "bg-plum text-white",
  off: "bg-surface text-ink hover:bg-tile-strong",
  offOnCard: "bg-tile text-ink hover:bg-tile-strong",
} as const;

export const FIELD =
  "min-h-14 w-full rounded-field bg-tile px-4.5 text-base font-medium text-ink transition-[background-color,box-shadow] placeholder:font-normal placeholder:text-muted hover:bg-tile-strong focus-visible:bg-surface focus-visible:shadow-[inset_0_0_0_2px_var(--color-plum)] focus-visible:outline-none";

export const CARD = "rounded-lg bg-surface";
