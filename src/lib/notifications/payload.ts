import { z } from "zod";

/**
 * What is stored in `notifications.payload` (jsonb). The schema has no `kind`
 * or `booking_id` column, so both live here. Text is rendered at send time so
 * template fixes apply to messages still in the queue.
 */
export const NOTIFICATION_KINDS = [
  "booking_requested",
  "booking_confirmed",
  "booking_declined",
  "booking_cancelled",
  "booking_reminder",
  "booking_rescheduled",
  "table_cleaning",
  "visit_thanks",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const LOCALES = ["uz", "ru"] as const;
export type MessageLocale = (typeof LOCALES)[number];

export const bookingSummarySchema = z.object({
  bookingId: z.uuid(),
  restaurantName: z.string().min(1).max(200),
  branchName: z.string().max(200).optional(),
  address: z.string().max(300).optional(),
  /** ISO instant; shown in Asia/Tashkent. */
  startsAt: z.iso.datetime({ offset: true }),
  partySize: z.number().int().positive().max(500),
  tableLabel: z.string().max(50).optional(),
  /** HTTPS Mini App link to the guest's live booking ticket (/me?tgwa=1). */
  ticketUrl: z.url({ protocol: /^https$/ }).max(500).optional(),
});

/** Staff-only details on a new request. */
const requestDetailsSchema = bookingSummarySchema.extend({
  guestName: z.string().max(200).optional(),
  guestPhone: z.string().max(32).optional(),
  branchPhone: z.string().max(32).optional(),
  occasion: z.string().max(200).optional(),
  note: z.string().max(1000).optional(),
  /** True on the mirror copy sent to the central Joyband ops group when the branch also has its own group. */
  isBackup: z.boolean().optional(),
});

const base = { locale: z.enum(LOCALES).default("uz") };

export const notificationPayloadSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("booking_requested"), ...base, data: requestDetailsSchema }),
  z.object({
    kind: z.literal("booking_confirmed"),
    ...base,
    data: requestDetailsSchema.extend({ audience: z.enum(["guest", "staff"]).default("guest") }),
  }),
  z.object({ kind: z.literal("booking_declined"), ...base, data: bookingSummarySchema }),
  z.object({
    kind: z.literal("booking_cancelled"),
    ...base,
    data: bookingSummarySchema.extend({ audience: z.enum(["guest", "staff"]).default("guest") }),
  }),
  z.object({ kind: z.literal("booking_reminder"), ...base, data: bookingSummarySchema }),
  z.object({
    kind: z.literal("booking_rescheduled"),
    ...base,
    data: bookingSummarySchema.extend({ previousStartsAt: z.iso.datetime({ offset: true }).optional() }),
  }),
  /** Staff chat: a booking entered `clearing`; the button marks the table clean. */
  z.object({ kind: z.literal("table_cleaning"), ...base, data: bookingSummarySchema }),
  /** Guest, after the visit. `bookAgainUrl` is the restaurant page; no button without it. */
  z.object({
    kind: z.literal("visit_thanks"),
    ...base,
    data: bookingSummarySchema.extend({ bookAgainUrl: z.url({ protocol: /^https?$/ }).max(500).optional() }),
  }),
]);

export type NotificationPayload = z.infer<typeof notificationPayloadSchema>;
export type NotificationPayloadInput = z.input<typeof notificationPayloadSchema>;
export type BookingSummary = z.infer<typeof bookingSummarySchema>;
