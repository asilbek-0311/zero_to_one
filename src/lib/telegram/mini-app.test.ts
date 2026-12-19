import { describe, expect, it } from "vitest";
import { miniAppMeUrl, miniAppUrl, openInTelegramUrl } from "./mini-app";

describe("miniAppUrl", () => {
  it("opens the site in the given locale with the Mini App flag", () => {
    expect(miniAppUrl("https://joyband.vercel.app", "ru")).toBe("https://joyband.vercel.app/ru?tgwa=1");
    expect(miniAppUrl("https://joyband.vercel.app/some/path", "uz")).toBe("https://joyband.vercel.app/uz?tgwa=1");
  });

  it("is null when Telegram would reject the URL (not https) or there is none", () => {
    expect(miniAppUrl("http://127.0.0.1:3000", "uz")).toBeNull();
    expect(miniAppUrl("not a url", "uz")).toBeNull();
    expect(miniAppUrl(undefined, "uz")).toBeNull();
  });
});

describe("miniAppMeUrl", () => {
  it("opens /me in the given locale with the Mini App flag", () => {
    expect(miniAppMeUrl("https://joyband.uz", "uz")).toBe("https://joyband.uz/uz/me?tgwa=1");
    expect(miniAppMeUrl("https://joyband.uz/anything", "ru")).toBe("https://joyband.uz/ru/me?tgwa=1");
  });

  it("rejects non-https URLs", () => {
    expect(miniAppMeUrl("http://localhost:3000", "uz")).toBeNull();
    expect(miniAppMeUrl(undefined, "uz")).toBeNull();
  });
});

describe("openInTelegramUrl", () => {
  it("starts the bot with the app payload", () => {
    expect(openInTelegramUrl("joyband_bot")).toBe("https://t.me/joyband_bot?start=app");
  });
});
