import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";

/** A problem, said calmly: icon and words, no red. */
export function Notice({ children, role, className = "" }: { children: ReactNode; role?: "alert" | "status"; className?: string }) {
  return (
    <p role={role} className={`flex items-start gap-3 rounded-field bg-alert-soft px-4.5 py-3.5 text-[15px] leading-snug font-medium text-ink ${className}`}>
      <CircleAlert aria-hidden size={20} strokeWidth={2.2} className="mt-px shrink-0 text-alert" />
      <span>{children}</span>
    </p>
  );
}
