import { describe, expect, it } from "vitest";
import { pollOutcome } from "./login-poll";

describe("pollOutcome", () => {
  it("reports rate limiting on HTTP 429 whatever the body", () => {
    expect(pollOutcome(429, { status: "rate_limited" })).toBe("rate_limited");
    expect(pollOutcome(429, null)).toBe("rate_limited");
  });

  it("passes through ok and expired", () => {
    expect(pollOutcome(200, { status: "ok" })).toBe("ok");
    expect(pollOutcome(200, { status: "expired" })).toBe("expired");
  });

  it("treats anything else as still pending", () => {
    expect(pollOutcome(200, { status: "pending" })).toBe("pending");
    expect(pollOutcome(200, "garbage")).toBe("pending");
    expect(pollOutcome(500, { status: "ok" })).toBe("pending");
  });
});
