import { describe, expect, it } from "vitest";
import { applyHit, clientIpFrom, evaluateWindow, rateLimitKey } from "./rate-limit";

const now = new Date("2026-12-19T12:00:00Z");
const WINDOW = 10 * 60 * 1000;

describe("applyHit", () => {
  it("starts a window at 1 when there is no row", () => {
    expect(applyHit(null, now, WINDOW)).toEqual({ count: 1, windowEndsAt: new Date(now.getTime() + WINDOW) });
  });

  it("increments inside the window and keeps its end", () => {
    const end = new Date(now.getTime() + 60_000);
    expect(applyHit({ count: 3, windowEndsAt: end }, now, WINDOW)).toEqual({ count: 4, windowEndsAt: end });
  });

  it("resets when the window has ended (end is exclusive)", () => {
    expect(applyHit({ count: 9, windowEndsAt: now }, now, WINDOW).count).toBe(1);
  });
});

describe("evaluateWindow", () => {
  const end = new Date(now.getTime() + 90_500);

  it("allows up to the limit", () => {
    expect(evaluateWindow({ count: 5, windowEndsAt: end }, 5, now)).toMatchObject({ allowed: true, retryAfterSeconds: 0 });
  });

  it("blocks above the limit and reports seconds until reset, rounded up", () => {
    expect(evaluateWindow({ count: 6, windowEndsAt: end }, 5, now)).toMatchObject({ allowed: false, retryAfterSeconds: 91 });
  });
});

describe("rateLimitKey", () => {
  it("hashes the client so raw IPs are not stored", () => {
    const key = rateLimitKey("draft", "203.0.113.7");
    expect(key).toMatch(/^draft:[0-9a-f]{32}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(rateLimitKey("draft", "203.0.113.7")).toBe(key);
    expect(rateLimitKey("draft", "203.0.113.8")).not.toBe(key);
  });
});

describe("clientIpFrom", () => {
  it("uses the first x-forwarded-for entry", () => {
    expect(clientIpFrom(new Headers({ "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" }))).toBe("1.2.3.4");
  });

  it("falls back to x-real-ip, then unknown", () => {
    expect(clientIpFrom(new Headers({ "x-real-ip": "5.6.7.8" }))).toBe("5.6.7.8");
    expect(clientIpFrom(new Headers())).toBe("unknown");
  });
});
