import { TelegramApiError, TelegramRateLimitError } from "@/lib/telegram/bot-api";

/** Give up after this many send attempts. */
export const MAX_ATTEMPTS = 5;
/** A claimed row is invisible to other workers for this long (crash safety). */
export const CLAIM_LEASE_MS = 5 * 60_000;
const BASE_DELAY_MS = 60_000;
const MAX_DELAY_MS = 60 * 60_000;
const MAX_ERROR_LENGTH = 500;

/** 1, 2, 4, 8 ... minutes after attempt 1, 2, 3, 4 ..., capped at an hour. */
export function retryDelayMs(attempts: number): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** exponent);
}

export type SendFailure =
  | { kind: "permanent"; message: string }
  | { kind: "retry"; message: string; retryAfterMs?: number };

/** Errors that will never succeed on retry (bad chat id, bot blocked, bad payload). */
export class PermanentSendError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentSendError";
  }
}

function errorMessage(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
  return text.slice(0, MAX_ERROR_LENGTH);
}

export function classifySendError(error: unknown): SendFailure {
  const message = errorMessage(error);
  if (error instanceof PermanentSendError) return { kind: "permanent", message };
  if (error instanceof TelegramRateLimitError) {
    return { kind: "retry", message, retryAfterMs: error.retryAfterSeconds * 1000 };
  }
  // 400 (chat not found, bad markup) and 403 (bot blocked or kicked) are final.
  if (error instanceof TelegramApiError && (error.errorCode === 400 || error.errorCode === 403)) {
    return { kind: "permanent", message };
  }
  return { kind: "retry", message };
}

export type FailurePlan =
  | { status: "failed"; error: string }
  | { status: "queued"; nextAttemptAt: Date; error: string };

/**
 * What to do with a row whose send just failed. `attempts` already counts the
 * attempt that failed.
 */
export function planAfterFailure(attempts: number, failure: SendFailure, now: Date): FailurePlan {
  if (failure.kind === "permanent" || attempts >= MAX_ATTEMPTS) {
    return { status: "failed", error: failure.message };
  }
  const delay = Math.max(retryDelayMs(attempts), failure.retryAfterMs ?? 0);
  return { status: "queued", nextAttemptAt: new Date(now.getTime() + delay), error: failure.message };
}
