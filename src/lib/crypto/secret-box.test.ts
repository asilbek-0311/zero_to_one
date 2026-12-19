import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decryptJson, decryptSecret, encryptJson, encryptSecret } from "./secret-box";

const KEY = randomBytes(32).toString("base64");
let saved: string | undefined;

beforeAll(() => {
  saved = process.env.INTEGRATIONS_ENC_KEY;
  process.env.INTEGRATIONS_ENC_KEY = KEY;
});

afterAll(() => {
  if (saved === undefined) delete process.env.INTEGRATIONS_ENC_KEY;
  else process.env.INTEGRATIONS_ENC_KEY = saved;
});

describe("secret-box", () => {
  it("round-trips a string", () => {
    const token = encryptSecret("hunter2");
    expect(token).not.toContain("hunter2");
    expect(decryptSecret(token)).toBe("hunter2");
  });

  it("round-trips an object", () => {
    const creds = { apiKey: "k", appId: "a", clientSecret: "s" };
    expect(decryptJson(encryptJson(creds))).toEqual(creds);
  });

  it("uses a fresh IV, so the same plaintext encrypts differently", () => {
    expect(encryptSecret("same")).not.toBe(encryptSecret("same"));
  });

  it("rejects a tampered token", () => {
    const token = encryptSecret("secret");
    const parts = token.split(".");
    const flipped = parts[1].slice(0, -1) + (parts[1].at(-1) === "A" ? "B" : "A");
    expect(() => decryptSecret([parts[0], flipped, parts[2]].join("."))).toThrow();
  });

  it("rejects a malformed token", () => {
    expect(() => decryptSecret("not-a-token")).toThrow("malformed secret token");
  });

  it("rejects a key of the wrong length", () => {
    process.env.INTEGRATIONS_ENC_KEY = randomBytes(16).toString("base64");
    expect(() => encryptSecret("x")).toThrow(/32 bytes/);
    process.env.INTEGRATIONS_ENC_KEY = KEY;
  });

  it("throws when no key is set", () => {
    delete process.env.INTEGRATIONS_ENC_KEY;
    expect(() => encryptSecret("x")).toThrow("INTEGRATIONS_ENC_KEY is not set");
    process.env.INTEGRATIONS_ENC_KEY = KEY;
  });
});
