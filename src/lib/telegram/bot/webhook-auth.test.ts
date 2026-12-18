import { describe, expect, it } from "vitest";
import { isAuthorizedWebhook } from "./webhook-auth";

describe("isAuthorizedWebhook", () => {
  it("accepts only the exact secret", () => {
    expect(isAuthorizedWebhook("s3cret_token-1", "s3cret_token-1")).toBe(true);
    expect(isAuthorizedWebhook("s3cret_token-2", "s3cret_token-1")).toBe(false);
    expect(isAuthorizedWebhook("s3cret", "s3cret_token-1")).toBe(false);
  });
  it("fails closed without a header or a configured secret", () => {
    expect(isAuthorizedWebhook(null, "s3cret_token-1")).toBe(false);
    expect(isAuthorizedWebhook("", "")).toBe(false);
    expect(isAuthorizedWebhook("anything", undefined)).toBe(false);
  });
});
