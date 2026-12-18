import { describe, expect, it } from "vitest";
import { TelegramApiError, TelegramNetworkError, TelegramRateLimitError } from "@/lib/telegram/bot-api";
import {
  classifySendError,
  MAX_ATTEMPTS,
  PermanentSendError,
  planAfterFailure,
  retryDelayMs,
} from "./backoff";

const NOW = new Date("2027-01-15T10:00:00.000Z");
const minutes = (n: number) => n * 60_000;

describe("retryDelayMs", () => {
  it("doubles from one minute", () => {
    expect([1, 2, 3, 4].map(retryDelayMs)).toEqual([minutes(1), minutes(2), minutes(4), minutes(8)]);
  });

  it("is capped at one hour", () => {
    expect(retryDelayMs(20)).toBe(minutes(60));
  });
});

describe("classifySendError", () => {
  it("retries rate limits after retry_after", () => {
    expect(classifySendError(new TelegramRateLimitError("sendMessage", "Too Many Requests", 30))).toMatchObject({
      kind: "retry",
      retryAfterMs: 30_000,
    });
  });

  it.each([400, 403])("gives up on Telegram %i", (code) => {
    expect(classifySendError(new TelegramApiError("sendMessage", code, "chat not found")).kind).toBe("permanent");
  });

  it("retries server errors and network failures", () => {
    expect(classifySendError(new TelegramApiError("sendMessage", 502, "Bad Gateway")).kind).toBe("retry");
    expect(classifySendError(new TelegramNetworkError("sendMessage", "timeout")).kind).toBe("retry");
    expect(classifySendError("weird").kind).toBe("retry");
  });

  it("treats PermanentSendError as final", () => {
    expect(classifySendError(new PermanentSendError("bad payload")).kind).toBe("permanent");
  });

  it("truncates long messages", () => {
    const failure = classifySendError(new Error("x".repeat(2000)));
    expect(failure.message.length).toBeLessThanOrEqual(500);
  });
});

describe("planAfterFailure", () => {
  it("schedules the next attempt with exponential backoff", () => {
    const plan = planAfterFailure(2, { kind: "retry", message: "502" }, NOW);
    expect(plan).toEqual({ status: "queued", nextAttemptAt: new Date(NOW.getTime() + minutes(2)), error: "502" });
  });

  it("waits at least retry_after", () => {
    const plan = planAfterFailure(1, { kind: "retry", message: "429", retryAfterMs: minutes(10) }, NOW);
    expect(plan.status === "queued" && plan.nextAttemptAt).toEqual(new Date(NOW.getTime() + minutes(10)));
  });

  it("gives up after the last attempt", () => {
    expect(planAfterFailure(MAX_ATTEMPTS, { kind: "retry", message: "502" }, NOW)).toEqual({
      status: "failed",
      error: "502",
    });
  });

  it("gives up at once on permanent errors", () => {
    expect(planAfterFailure(1, { kind: "permanent", message: "403" }, NOW).status).toBe("failed");
  });
});
