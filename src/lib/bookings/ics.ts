/**
 * Pure RFC 5545 `.ics` calendar event generator for guest bookings.
 * Client- and server-safe (no Node or DB imports).
 */

export interface BookingIcsInput {
  /** Stable booking identifier (UUID). */
  uid: string;
  /** Event title, e.g. "Joyband: Oltin Dasturxon". */
  summary: string;
  /** Optional venue address. */
  location?: string | null;
  /** Optional details (party size, table, phone). */
  description?: string | null;
  /** Optional restaurant or booking URL. */
  url?: string | null;
  startsAt: Date | string;
  endsAt: Date | string;
  /** Timestamp for DTSTAMP (defaults to startsAt for deterministic rendering). */
  dtStamp?: Date | string;
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** UTC basic ISO 8601 format required by RFC 5545 (`YYYYMMDDTHHMMSSZ`). */
export function formatIcsUtc(value: Date | string): string {
  const d = toDate(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/** Escape RFC 5545 TEXT values (`\`, `;`, `,`, newlines). */
export function escapeIcsText(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("\r\n", "\\n")
    .replaceAll("\n", "\\n")
    .replaceAll("\r", "\\n")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,");
}

/** Fold lines to <= 75 UTF-8 octets using CRLF + single space (RFC 5545 §3.1). */
export function foldIcsLine(line: string): string {
  const encoder = new TextEncoder();
  const maxBytes = 75;
  if (encoder.encode(line).length <= maxBytes) return line;

  const chunks: string[] = [];
  let current = "";
  let bytes = 0;
  let limit = maxBytes;

  for (const ch of line) {
    const chBytes = encoder.encode(ch).length;
    if (bytes + chBytes > limit && current.length > 0) {
      chunks.push(current);
      current = ` ${ch}`;
      bytes = 1 + chBytes;
      limit = maxBytes;
    } else {
      current += ch;
      bytes += chBytes;
    }
  }
  if (current) chunks.push(current);
  return chunks.join("\r\n");
}

export function buildBookingIcs(input: BookingIcsInput): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Joyband//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(input.uid)}@joyband.uz`,
    `DTSTAMP:${formatIcsUtc(input.dtStamp ?? input.startsAt)}`,
    `DTSTART:${formatIcsUtc(input.startsAt)}`,
    `DTEND:${formatIcsUtc(input.endsAt)}`,
    `SUMMARY:${escapeIcsText(input.summary)}`,
    ...(input.location?.trim() ? [`LOCATION:${escapeIcsText(input.location.trim())}`] : []),
    ...(input.description?.trim() ? [`DESCRIPTION:${escapeIcsText(input.description.trim())}`] : []),
    ...(input.url?.trim() ? [`URL:${input.url.trim()}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function icsDataUrl(icsContent: string): string {
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(icsContent)}`;
}
