import { describe, expect, it } from "vitest";
import { isAuthorizedIikoDelivery } from "./webhook-auth";

describe("isAuthorizedIikoDelivery", () => {
  it("accepts the integration's secret", () => {
    expect(isAuthorizedIikoDelivery("s3cret", "s3cret", undefined)).toBe(true);
  });

  it("accepts a Bearer-prefixed header", () => {
    expect(isAuthorizedIikoDelivery("Bearer s3cret", "s3cret", undefined)).toBe(true);
  });

  it("accepts the global env secret when the integration has none", () => {
    expect(isAuthorizedIikoDelivery("global", null, "global")).toBe(true);
  });

  it("rejects a wrong secret", () => {
    expect(isAuthorizedIikoDelivery("nope", "s3cret", "global")).toBe(false);
  });

  it("fails closed with no header or no secret", () => {
    expect(isAuthorizedIikoDelivery(null, "s3cret", "global")).toBe(false);
    expect(isAuthorizedIikoDelivery("s3cret", null, undefined)).toBe(false);
    expect(isAuthorizedIikoDelivery("", "", "")).toBe(false);
  });
});
