/**
 * Small pure helpers for the guest booking ticket: a short human-readable
 * reservation number, masked phone display, and map direction links.
 */

/**
 * Deterministic 4-digit reservation number (1000–9999) derived from a booking
 * UUID, so guests and hosts can confirm a booking at the door without reading
 * a UUID or needing a schema migration.
 */
export function bookingNumber(bookingId: string): string {
  const hex = bookingId.replace(/-/g, "").slice(0, 8);
  const value = Number.parseInt(hex, 16);
  if (!Number.isFinite(value)) return "0000";
  return String(1000 + (value % 9000));
}

/**
 * Privacy-safe phone hint for signed-in UI ("+998 … 45 67"). Never returns
 * the full phone number when shorter than 6 digits.
 */
export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return null;
  const tail = digits.slice(-4);
  const formattedTail = `${tail.slice(0, 2)} ${tail.slice(2)}`;
  if (digits.startsWith("998") && digits.length === 12) {
    return `+998 … ${formattedTail}`;
  }
  return `… ${formattedTail}`;
}

export interface DirectionsLinks {
  yandex: string;
  google: string;
}

/** Yandex Maps & Google Maps links from coordinates, falling back to an address query. */
export function directionsLinks(input: {
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  restaurantName?: string | null;
}): DirectionsLinks | null {
  const { lat, lng, address, restaurantName } = input;
  if (typeof lat === "number" && typeof lng === "number" && Number.isFinite(lat) && Number.isFinite(lng)) {
    return {
      yandex: `https://yandex.uz/maps/?pt=${lng},${lat}&z=17&l=map`,
      google: `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    };
  }
  const query = [restaurantName, address].filter((v) => Boolean(v && v.trim())).join(", ");
  if (!query) return null;
  const encoded = encodeURIComponent(query);
  return {
    yandex: `https://yandex.uz/maps/?text=${encoded}`,
    google: `https://www.google.com/maps/search/?api=1&query=${encoded}`,
  };
}
