"use client";

import { CalendarCheck } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Phones: a floating "book" button that scrolls to the booking card, and gets
 * out of the way while that card is on screen.
 */
export function BookCta({ label }: { label: string }) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const target = document.getElementById("book");
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) => setHidden(entry.isIntersecting), { rootMargin: "0px 0px -25% 0px" });
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <a
      href="#book"
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : undefined}
      className={`fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto flex h-17 max-w-sm items-center justify-between rounded-lg bg-plum px-6 text-[17px] font-bold text-white shadow-float transition-[transform,opacity] duration-300 ease-out-expo lg:hidden ${
        hidden ? "pointer-events-none translate-y-6 opacity-0" : ""
      }`}
    >
      {label}
      <span className="flex size-11 items-center justify-center rounded-full bg-orchid text-ink">
        <CalendarCheck aria-hidden size={21} strokeWidth={2.2} />
      </span>
    </a>
  );
}
