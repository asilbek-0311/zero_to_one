import { CLOVER, SOFA, SOFA_WIDTH, TABLE, WORD, WORD_BOX, WORD_DOT } from "./logo-paths";

interface MarkProps {
  /** Sets the size, e.g. "size-11". */
  className?: string;
  /** For coal backgrounds: lime clover, coal letter and table. */
  inverted?: boolean;
}

/**
 * The mark. "Joy band" means "this place is taken": the J is a curved
 * restaurant sofa seen from above, hugging a round table, and the clover is
 * four seats around it. Inside a `group` the table hops on hover.
 * Drawn by design/logo/build.py.
 */
export function LogoMark({ className = "size-11", inverted = false }: MarkProps) {
  return (
    <svg aria-hidden="true" viewBox="6 6 88 88" className={`shrink-0 ${className}`}>
      <path d={CLOVER} className={inverted ? "fill-lime" : "fill-coal"} />
      <g transform="translate(10 10) scale(.8)">
        <path d={SOFA} fill="none" strokeWidth={SOFA_WIDTH} strokeLinecap="round" className={inverted ? "stroke-coal" : "stroke-white"} />
        <circle
          {...TABLE}
          className={`transition-transform duration-300 ease-out-expo group-hover:-translate-y-3 ${inverted ? "fill-coal" : "fill-lime"}`}
        />
      </g>
    </svg>
  );
}

/** The word in the colour of the text around it; the "o" is a place already taken. Set the height. */
export function Wordmark({ className = "h-6" }: { className?: string }) {
  const { x, y, width, height } = WORD_BOX;
  return (
    <svg role="img" aria-label="Joyband" viewBox={`${x} ${y} ${width} ${height}`} className={`w-auto shrink-0 ${className}`}>
      <circle {...WORD_DOT} className="fill-lime" />
      <path d={WORD} fill="currentColor" />
    </svg>
  );
}

export function Logo({ className = "", inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={`group flex items-center gap-2.5 ${inverted ? "text-white" : "text-ink"} ${className}`}>
      <LogoMark inverted={inverted} className="size-10 min-[360px]:size-11" />
      {/* The tail of the "y" hangs below the line, so the word is nudged down to look centred. */}
      <Wordmark className="mt-1.5 h-6 min-[360px]:h-7" />
    </span>
  );
}
