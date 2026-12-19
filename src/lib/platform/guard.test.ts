import { describe, expect, it } from "vitest";
import { asPlatformAdmin, platformGate } from "./guard";

const admin = { id: "u1", isPlatformAdmin: true };
const owner = { id: "u2", isPlatformAdmin: false };

describe("platformGate", () => {
  it("asks signed-out visitors to sign in", () => {
    expect(platformGate(null)).toBe("signed_out");
    expect(platformGate(undefined)).toBe("signed_out");
  });

  it("refuses users without is_platform_admin, whatever else they are", () => {
    expect(platformGate(owner)).toBe("forbidden");
  });

  it("allows platform admins", () => {
    expect(platformGate(admin)).toBe("allowed");
  });

  it("does not treat truthy non-boolean flags as admin", () => {
    expect(platformGate({ id: "u3", isPlatformAdmin: "true" as unknown as boolean })).toBe("forbidden");
  });
});

describe("asPlatformAdmin", () => {
  it("returns the same user for admins and null for everyone else", () => {
    expect(asPlatformAdmin(admin)).toBe(admin);
    expect(asPlatformAdmin(owner)).toBeNull();
    expect(asPlatformAdmin(null)).toBeNull();
  });
});
