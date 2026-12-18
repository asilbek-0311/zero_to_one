const UZ_COUNTRY_CODE = "998";
/** Uzbek national significant number: 2-digit operator/area code + 7 digits. */
const UZ_NATIONAL_LENGTH = 9;
const E164 = /^\+[1-9]\d{7,14}$/;

/**
 * Normalise a phone number to E.164 (`+998901234567`).
 *
 * Telegram's `contact.phone_number` usually arrives without the plus
 * (`998901234567`); people type `+998 90 123-45-67`, `(90) 123 45 67`,
 * or `00998...`. A bare 9-digit number is taken as Uzbek.
 * Returns null when the input cannot be a valid number.
 */
export function normalizePhone(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^[+\d\s().-]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.length === UZ_NATIONAL_LENGTH) {
    digits = UZ_COUNTRY_CODE + digits;
  }

  if (digits.startsWith(UZ_COUNTRY_CODE) && digits.length !== UZ_COUNTRY_CODE.length + UZ_NATIONAL_LENGTH) {
    return null;
  }
  const e164 = `+${digits}`;
  return E164.test(e164) ? e164 : null;
}
