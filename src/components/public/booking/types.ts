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

export interface SignedInGuest {
  name: string;
  hasPhone: boolean;
  maskedPhone: string | null;
}

export interface BookingWidgetProps {
  slug: string;
  restaurantName: string;
  address: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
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
  /** Signed-in guest from the session cookie, when present. */
  initialUser: SignedInGuest | null;
}

export interface DraftInfo {
  bookingId: string;
  botUrl: string;
  expiresAt: string;
  startsAt: string;
  endsAt: string;
  partySize: number;
  dateLabel: string;
  time: string;
  guestName: string;
  summary: string;
  /** Bound to the signed-in user, so the Mini App or verified web guest can confirm it in place. */
  bound: boolean;
}
