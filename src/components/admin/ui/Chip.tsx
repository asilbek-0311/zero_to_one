import type { ReactNode } from "react";
import { CHIP_TONE_CLASS, cx, type ChipTone } from "./styles";

interface ChipProps {
  tone?: ChipTone;
  children: ReactNode;
  className?: string;
}

export function Chip({ tone = "neutral", children, className }: ChipProps) {
  return (
    <span
      className={cx(
        "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        CHIP_TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
