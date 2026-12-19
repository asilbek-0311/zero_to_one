/**
 * Client-side reading of the Telegram sign-in endpoints. Browser-safe: no
 * server imports. A 429 means the per-IP rate limit was hit; the UI stops
 * polling and asks the user to wait instead of spinning forever.
 */
export type PollOutcome = "ok" | "pending" | "expired" | "rate_limited";

export const RATE_LIMITED_STATUS = 429;

export function pollOutcome(httpStatus: number, body: unknown): PollOutcome {
  if (httpStatus === RATE_LIMITED_STATUS) return "rate_limited";
  if (httpStatus < 200 || httpStatus >= 300) return "pending";
  const status = typeof body === "object" && body !== null && "status" in body ? body.status : undefined;
  return status === "ok" || status === "expired" ? status : "pending";
}

export class SignInRateLimitedError extends Error {
  constructor() {
    super("Too many sign-in attempts");
    this.name = "SignInRateLimitedError";
  }
}
