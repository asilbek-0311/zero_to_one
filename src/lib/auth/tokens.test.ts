import { describe, expect, it } from "vitest";
import { generateToken, hashToken, isWellFormedToken, safeEqual } from "./tokens";

describe("generateToken", () => {
  it("returns 43 base64url characters (32 random bytes)", () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("never repeats", () => {
    const tokens = new Set(Array.from({ length: 200 }, () => generateToken()));
    expect(tokens.size).toBe(200);
  });
});

describe("hashToken", () => {
  it("is a deterministic hex SHA-256", () => {
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("differs from the raw token", () => {
    const token = generateToken();
    expect(hashToken(token)).not.toBe(token);
    expect(hashToken(token)).toHaveLength(64);
  });
});

describe("isWellFormedToken", () => {
  it("accepts generated tokens", () => {
    expect(isWellFormedToken(generateToken())).toBe(true);
  });

  it.each(["", "short", "a".repeat(42), "a".repeat(44), `${"a".repeat(42)}=`, `${"a".repeat(42)}/`, null, undefined])(
    "rejects %s",
    (value) => {
      expect(isWellFormedToken(value)).toBe(false);
    },
  );
});

describe("safeEqual", () => {
  it("compares strings in constant time", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});
