export interface DateChoice {
  /** YYYY-MM-DD, Tashkent. */
  value: string;
  /** Short weekday or "Today" / "Tomorrow". */
  top: string;
  /** Day of month. */
  day: string;
  /** Full label for summaries, e.g. "Fri, 25 Dec". */
  label: string;
}

export interface BookingWidgetProps {
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
  maxParty: number;
  holdMinutes: number;
  cancelCutoffHours: number;
  dates: DateChoice[];
  initialDate: string;
  initialParty: number;
  initialTime: string | null;
  initialTimes: string[];
  /** Occasion key -> localized perk text. */
  perks: Record<string, string>;
  /** Occasion key -> localized label. */
  occasions: { key: string; label: string }[];
}

export interface DraftInfo {
  bookingId: string;
  botUrl: string;
  expiresAt: string;
  startsAt: string;
  endsAt: string;
  partySize: number;
  summary: string;
  /** Bound to the signed-in user, so the Mini App can confirm it in place. */
  bound: boolean;
}
