"use client";

import { hhmm } from "@/lib/admin/format";
import { useNow } from "../hooks";

/** Big Tashkent clock for the host stand. */
export function Clock({ initial }: { initial: number }) {
  const now = useNow(initial, 15_000);
  return (
    <time dateTime={new Date(now).toISOString()} className="hidden px-1 text-xl font-semibold tabular lg:block">
      {hhmm(now)}
    </time>
  );
}
