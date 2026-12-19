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
    <section aria-labelledby={id} className="grid gap-5 border-t border-hairline pt-8 md:grid-cols-[240px_1fr]">
      <div className="flex flex-col gap-1.5">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {hint && <p className="text-sm leading-relaxed text-muted">{hint}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
