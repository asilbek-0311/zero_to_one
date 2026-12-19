import { describe, expect, it } from "vitest";
import { sessionCookieOptions } from "./session-cookie";

const EXPIRES = new Date("2027-02-14T12:00:00Z");

describe("sessionCookieOptions", () => {
  it("keeps the web cookie SameSite=Lax and not partitioned", () => {
    expect(sessionCookieOptions("web", EXPIRES, true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      expires: EXPIRES,
    });
  });

  it("makes the Mini App cookie work in Telegram's iframe: SameSite=None, Secure, Partitioned", () => {
    expect(sessionCookieOptions("miniapp", EXPIRES, true)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
      expires: EXPIRES,
    });
  });

  it("falls back to Lax outside production, where SameSite=None without Secure would be dropped", () => {
    const options = sessionCookieOptions("miniapp", EXPIRES, false);
    expect(options).toMatchObject({ httpOnly: true, secure: false, sameSite: "lax" });
    expect(options.partitioned).toBeUndefined();
  });
});
