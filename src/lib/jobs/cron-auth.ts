import { createHash, timingSafeEqual } from "node:crypto";

const MIN_SECRET_LENGTH = 16;

const digest = (value: string) => createHash("sha256").update(value).digest();

/**
 * True when the Authorization header is exactly `Bearer <secret>`. Fails
 * closed when the secret is missing or too short. Hashing both sides first
 * keeps the comparison constant-time regardless of input length.
 */
export function isAuthorizedCronRequest(authorization: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < MIN_SECRET_LENGTH || !authorization) return false;
  return timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`));
}
