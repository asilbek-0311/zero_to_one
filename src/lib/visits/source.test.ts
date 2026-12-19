import { describe, expect, it } from "vitest";
import { guessSource, linkSource } from "./source";

const visit = (over: Partial<Parameters<typeof guessSource>[0]> = {}) => ({ search: "", referrer: "", userAgent: "Mozilla/5.0 (iPhone)", ...over });

describe("linkSource", () => {
  it("reads the campaign from the link", () => {
    expect(linkSource("?from=instagram&party=4")).toBe("instagram");
    expect(linkSource("?utm_source=flyer")).toBe("flyer");
    expect(linkSource("?party=4")).toBeNull();
    expect(linkSource(`?from=${"x".repeat(90)}`)).toHaveLength(32);
  });
});

describe("guessSource", () => {
  it("knows Instagram by its in-app browser, its link mark and its address", () => {
    expect(guessSource(visit({ userAgent: "Mozilla/5.0 (iPhone) Mobile/15E148 Instagram 361.0.0.1" }))).toBe("instagram");
    expect(guessSource(visit({ search: "?igsh=abc" }))).toBe("instagram");
    expect(guessSource(visit({ referrer: "https://l.instagram.com/?u=x" }))).toBe("instagram");
  });

  it("knows the bot, Telegram and search", () => {
    expect(guessSource(visit({ search: "?tgwa=1" }))).toBe("telegram");
    expect(guessSource(visit({ referrer: "https://t.me/" }))).toBe("telegram");
    expect(guessSource(visit({ referrer: "https://www.google.co.uz/" }))).toBe("google");
    expect(guessSource(visit({ referrer: "https://yandex.uz/search" }))).toBe("yandex");
  });

  it("does not guess for our own pages, look-alikes and direct visits", () => {
    expect(guessSource(visit({ referrer: "https://joyband.uz/ru" }))).toBeNull();
    expect(guessSource(visit({ referrer: "https://notinstagram.com/" }))).toBeNull();
    expect(guessSource(visit())).toBeNull();
  });
});
