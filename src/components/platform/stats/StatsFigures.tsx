import { ChevronRight } from "lucide-react";
import { cx } from "@/components/admin/ui/styles";

export interface Step {
  key: string;
  value: string;
  label: string;
  /** The number this page is about: shown on lime. */
  main?: boolean;
}

/** A number that moves in again when it changes, so the eye catches it. */
function Live({ value, className }: { value: string; className: string }) {
  return (
    <span key={value} className={cx("inline-block animate-rise", className)}>
      {value}
    </span>
  );
}

/** From opening the site to sitting at the table, left to right. */
export function Journey({ title, steps }: { title: string; steps: readonly Step[] }) {
  return (
    <section aria-label={title}>
      <ol className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        {steps.map((step, i) => (
          <li key={step.key} className={cx("relative flex flex-col gap-2 rounded-lg p-5 lg:p-6", step.main ? "bg-lime max-lg:col-span-2" : "bg-surface")}>
            <Live value={step.value} className="text-[2.75rem] leading-none sm:text-[3.25rem] font-extrabold tracking-[-0.04em]" />
            <span className={cx("text-[15px] leading-snug", step.main ? "font-semibold text-ink" : "text-muted")}>{step.label}</span>
            {i > 0 && (
              <span aria-hidden className="absolute top-1/2 -left-4 z-10 hidden size-6 -translate-y-1/2 items-center justify-center rounded-full bg-coal text-white lg:flex">
                <ChevronRight size={15} strokeWidth={3} />
              </span>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Facts({ facts }: { facts: readonly Step[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 rounded-lg bg-surface p-6 lg:grid-cols-5">
      {facts.map((fact) => (
        <div key={fact.key} className="flex flex-col gap-1.5">
          <dt className="text-sm leading-snug text-muted">{fact.label}</dt>
          <dd className="order-first">
            <Live value={fact.value} className="text-[1.75rem] leading-none font-extrabold tracking-[-0.03em]" />
          </dd>
        </div>
      ))}
    </dl>
  );
}
