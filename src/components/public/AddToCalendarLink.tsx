import { CalendarPlus } from "lucide-react";
import { BTN } from "@/components/ui/styles";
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
      className={className ?? BTN.soft}
    >
      <CalendarPlus aria-hidden size={18} strokeWidth={2.3} />
      {label}
    </a>
  );
}
