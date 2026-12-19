/** Client-safe display helpers. Every time shown to staff is Tashkent time. */

export const ADMIN_TIMEZONE = "Asia/Tashkent";

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ADMIN_TIMEZONE,
});

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: ADMIN_TIMEZONE,
});

/** "19:40" in Tashkent. */
export function hhmm(t: number): string {
  return timeFormat.format(t);
}

/** "2026-12-19" in Tashkent. */
export function isoDate(t: number): string {
  return dateFormat.format(t);
}

/** "+998 90 123 45 67" for Uzbek E.164 numbers, else unchanged. */
export function formatPhone(phone: string | null): string {
  if (!phone) return "";
  const m = /^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}

/** "1 250 000" (thin grouping, no currency). */
export function formatUzs(amount: number): string {
  return String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function firstName(name: string | null): string {
  return name?.trim().split(/\s+/)[0] ?? "";
}

/** Whole minutes from a to b (b - a), rounded toward zero. */
export function minutesBetween(a: number, b: number): number {
  return Math.trunc((b - a) / 60_000);
}
