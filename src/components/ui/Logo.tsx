/** The mark: a plum tile with an orchid letter. */
export function LogoMark({ className = "size-10 text-xl" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-[34%] bg-plum leading-none font-extrabold text-orchid ${className}`}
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
