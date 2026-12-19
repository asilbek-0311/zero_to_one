/** The mark: a plum tile with an orchid letter. */
export function LogoMark({ className = "size-10 text-xl", inverted = false }: { className?: string; /** For plum backgrounds: orchid tile, plum letter. */ inverted?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-[34%] leading-none font-extrabold ${inverted ? "bg-orchid text-plum" : "bg-plum text-orchid"} ${className}`}
    >
      J
    </span>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="text-[1.375rem] leading-none font-extrabold tracking-[-0.03em] text-ink">Joyband</span>
    </span>
  );
}
