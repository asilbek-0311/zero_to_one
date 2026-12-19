import { createHash, timingSafeEqual } from "node:crypto";

/**
 * iiko echoes the `authToken` set via `webhooks/update_settings` in the
 * `Authorization` header of every delivery (iiko webhook guide). We compare it
 * to the secret stored for the integration, and — for the single-org pilot — to
 * an optional global `IIKO_WEBHOOK_SECRET`. Whether iiko adds a `Bearer ` prefix
 * is not documented, so we strip one if present and compare the raw token.
 *
 * Comparing SHA-256 digests keeps it constant-time for any input length, and it
 * fails closed: no configured secret, or no header, means not authorized.
 */
const digest = (value: string) => createHash("sha256").update(value, "utf8").digest();

function stripBearer(header: string): string {
  return header.startsWith("Bearer ") ? header.slice("Bearer ".length) : header;
}

function matches(header: string | null, secret: string | null | undefined): boolean {
  if (!secret || !header) return false;
  return timingSafeEqual(digest(stripBearer(header)), digest(secret));
}

/** True when the delivery's Authorization header matches the integration secret or the global env secret. */
export function isAuthorizedIikoDelivery(
  header: string | null,
  integrationSecret: string | null | undefined,
  envSecret: string | undefined = process.env.IIKO_WEBHOOK_SECRET,
): boolean {
  return matches(header, integrationSecret) || matches(header, envSecret);
}
