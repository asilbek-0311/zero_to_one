import { z } from "zod";

/** Branch booking rules (SPEC 6.1, plus MVP additions). All values in minutes. */
export const bookingSettingsSchema = z.object({
  autoConfirm: z.boolean(),
  slotMinutes: z.number().int().min(5).max(120),
  /** Keys: "1-2", "3-6", "7+" — inclusive ranges, "N+" open-ended. */
  durationByParty: z.record(z.string(), z.number().int().min(15).max(600)),
  bufferMinutes: z.number().int().min(0).max(120),
  minNoticeMinutes: z.number().int().min(0).max(7 * 24 * 60),
  maxDaysAhead: z.number().int().min(1).max(365),
  maxPartyOnline: z.number().int().min(1).max(100),
  cancelCutoffMinutes: z.number().int().min(0).max(7 * 24 * 60),
  /** How long a web draft holds its table while the guest confirms in Telegram (F4). */
  holdMinutes: z.number().int().min(5).max(60),
  clearingMinutes: z.number().int().min(0).max(120),
  walkInMinMinutes: z.number().int().min(15).max(600),
  /** Last online booking may start this long before closing. MVP addition. */
  lastBookingBeforeCloseMinutes: z.number().int().min(0).max(600),
});

export type BookingSettings = z.infer<typeof bookingSettingsSchema>;

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  autoConfirm: false,
  slotMinutes: 30,
  durationByParty: { "1-2": 120, "3-6": 120, "7+": 150 },
  bufferMinutes: 10,
  minNoticeMinutes: 60,
  maxDaysAhead: 30,
  maxPartyOnline: 10,
  cancelCutoffMinutes: 120,
  holdMinutes: 15,
  clearingMinutes: 10,
  walkInMinMinutes: 45,
  lastBookingBeforeCloseMinutes: 60,
};

/** Merge stored (possibly partial or older) settings over defaults, then validate. */
export function resolveBookingSettings(stored: unknown): BookingSettings {
  const partial = bookingSettingsSchema.partial().safeParse(stored ?? {});
  const merged = { ...DEFAULT_BOOKING_SETTINGS, ...(partial.success ? partial.data : {}) };
  return bookingSettingsSchema.parse(merged);
}

const FALLBACK_DURATION_MINUTES = 120;

/** Visit duration for a party size, from `durationByParty` ranges. */
export function durationForParty(settings: BookingSettings, party: number): number {
  for (const [key, minutes] of Object.entries(settings.durationByParty)) {
    const open = /^(\d+)\+$/.exec(key);
    if (open && party >= Number(open[1])) return minutes;
    const range = /^(\d+)-(\d+)$/.exec(key);
    if (range && party >= Number(range[1]) && party <= Number(range[2])) return minutes;
  }
  return FALLBACK_DURATION_MINUTES;
}
