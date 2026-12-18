import { describe, expect, it } from "vitest";
import { isAuthorizedCronRequest } from "./cron-auth";

const SECRET = "s3cret-value-long-enough";

describe("isAuthorizedCronRequest", () => {
  it("accepts the exact bearer secret", () => {
    expect(isAuthorizedCronRequest(`Bearer ${SECRET}`, SECRET)).toBe(true);
  });

  it.each([
    ["missing header", null],
    ["empty header", ""],
    ["wrong secret", "Bearer nope-nope-nope-nope"],
    ["no scheme", SECRET],
    ["wrong scheme", `Basic ${SECRET}`],
    ["trailing data", `Bearer ${SECRET}x`],
    ["prefix only", `Bearer ${SECRET.slice(0, -1)}`],
  ])("rejects %s", (_, header) => {
    expect(isAuthorizedCronRequest(header, SECRET)).toBe(false);
  });

  it("fails closed when the secret is not configured", () => {
    expect(isAuthorizedCronRequest("Bearer ", undefined)).toBe(false);
    expect(isAuthorizedCronRequest("Bearer ", "")).toBe(false);
  });

  it("fails closed when the secret is too short", () => {
    expect(isAuthorizedCronRequest("Bearer short", "short")).toBe(false);
  });
});
