import { buildBookingIcs, icsDataUrl, type BookingIcsInput } from "@/lib/bookings/ics";

interface AddToCalendarLinkProps {
  event: BookingIcsInput;
  filename: string;
  label: string;
  className?: string;
}

/** Downloads an RFC 5545 `.ics` file directly (works on iOS, Android, macOS, Windows). */
export function AddToCalendarLink({ event, filename, label, className }: AddToCalendarLinkProps) {
  const href = icsDataUrl(buildBookingIcs(event));
  return (
    <a
      href={href}
      download={filename}
      className={
        className ??
        "inline-flex h-11 items-center justify-center gap-2 rounded-[12px] border border-hairline bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:border-green-800/60 hover:text-green-800"
      }
    >
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
      {label}
    </a>
  );
}
