import { cx } from "@/components/admin/ui/styles";

interface Bar {
  day: string;
  value: number;
  /** "19 дек" under the bar. */
  short: string;
  /** "19 декабря: 12" for the tooltip and screen readers. */
  label: string;
}

/** Up to this many days every bar shows its number and date. */
const ALL_LABELS = 10;

/** One number per day as bars from zero. One series, so one color and no legend. */
export function DayBars({ title, bars }: { title: string; bars: readonly Bar[] }) {
  const top = Math.max(1, ...bars.map((b) => b.value));
  const peak = bars.findLastIndex((b) => b.value === top);
  const every = bars.length <= ALL_LABELS ? 1 : Math.ceil(bars.length / 6);
  const numbered = (i: number) => bars[i].value > 0 && (bars.length <= ALL_LABELS || i === peak || i === bars.length - 1);
  const dated = (i: number) => (bars.length - 1 - i) % every === 0;

  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-4 rounded-lg bg-surface p-6">
      <h2 className="text-[17px] font-bold tracking-[-0.02em]">{title}</h2>
      <ol className={cx("flex h-40 items-stretch", bars.length <= ALL_LABELS ? "gap-2" : "gap-0.5")}>
        {bars.map((bar, i) => (
          <li key={bar.day} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end" aria-label={bar.label}>
            <span
              aria-hidden
              className="pointer-events-none absolute -top-2 z-10 hidden rounded-md bg-coal px-2.5 py-1.5 text-[13px] leading-none font-semibold whitespace-nowrap text-white group-hover:block"
            >
              {bar.label}
            </span>
            <span aria-hidden className="mb-1.5 text-[15px] leading-none font-bold tabular-nums">
              {numbered(i) ? bar.value : ""}
            </span>
            <span
              aria-hidden
              className={cx("w-full max-w-9 transition-[height] duration-500", bar.value > 0 ? "rounded-t-[4px] bg-coal group-hover:bg-coal-hi" : "bg-line-strong")}
              style={{ height: bar.value > 0 ? `${Math.max(4, (bar.value / top) * 72)}%` : 2 }}
            />
            <span aria-hidden className="mt-2 h-4 text-[13px] leading-4 whitespace-nowrap text-muted">
              {dated(i) ? bar.short : ""}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
