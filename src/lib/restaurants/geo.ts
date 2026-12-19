/**
 * "Near me" without storing where the guest is: the browser asks for the
 * position, rounds it to ~100 m and keeps it in a short-lived cookie that only
 * the discovery page reads. Never in the URL, never logged.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export const NEAR_COOKIE = "jb_near";
/** One hour: long enough for a search session, short enough to not track anyone. */
export const NEAR_COOKIE_MAX_AGE = 60 * 60;

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Great-circle distance in kilometres (haversine). */
export function distanceKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Cookie value: three decimals (~100 m), so the exact spot is never kept. */
export function formatNearCookie({ lat, lng }: LatLng): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

const COOKIE_RE = /^(-?\d{1,2}(?:\.\d{1,6})?),(-?\d{1,3}(?:\.\d{1,6})?)$/;

/** Lenient: anything odd means "no location". */
export function parseNearCookie(value: string | undefined): LatLng | null {
  const match = value ? COOKIE_RE.exec(value) : null;
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
