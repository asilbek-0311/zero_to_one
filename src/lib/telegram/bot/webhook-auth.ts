import { createHash, timingSafeEqual } from "node:crypto";

export const SECRET_HEADER = "x-telegram-bot-api-secret-token";

const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

/**
 * True when Telegram's `X-Telegram-Bot-Api-Secret-Token` header equals
 * TELEGRAM_WEBHOOK_SECRET. Fails closed when the secret is not configured.
 * Comparing SHA-256 digests keeps it constant-time for any input length.
 */
export function isAuthorizedWebhook(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  return timingSafeEqual(digest(header), digest(secret));
}
