import type { ReactNode } from "react";

interface Props {
  id: string;
  title: string;
  hint?: string;
  children: ReactNode;
}

/** A settings block: title on the left on wide screens, form on the right. */
export function Section({ id, title, hint, children }: Props) {
  return (
    <section aria-labelledby={id} className="grid gap-6 rounded-xl bg-surface p-5 sm:p-8 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-10">
      <div className="flex flex-col gap-1.5">
        <h2 id={id} className="type-h2">
          {title}
        </h2>
        {hint && <p className="text-[15px] leading-relaxed text-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
