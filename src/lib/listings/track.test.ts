import { describe, expect, it } from "vitest";
import { cleanSource, isRobot, visitorMark } from "./track";

describe("counting people", () => {
  const client = { ip: "203.0.113.7", userAgent: "Mozilla/5.0 (iPhone) Instagram", language: "ru" };

  it("gives one mark per person and day, and nothing readable", () => {
    const mark = visitorMark("secret", "2026-12-20", client);
    expect(visitorMark("secret", "2026-12-20", { ...client })).toBe(mark);
    expect(visitorMark("secret", "2026-12-21", client)).not.toBe(mark);
    expect(visitorMark("secret", "2026-12-20", { ...client, userAgent: "Android" })).not.toBe(mark);
    expect(visitorMark("other", "2026-12-20", client)).not.toBe(mark);
    expect(mark).toMatch(/^[0-9a-f]{32}$/);
  });

  it("knows robots from phones", () => {
    for (const ua of [null, "", "Googlebot/2.1", "TelegramBot (like TwitterBot)", "facebookexternalhit/1.1", "curl/8.0"]) expect(isRobot(ua)).toBe(true);
    expect(isRobot(client.userAgent)).toBe(false);
  });

  it("accepts only short campaign labels", () => {
    expect(cleanSource(" Instagram ")).toBe("instagram");
    for (const bad of ["", "a b", "<script>", "a".repeat(33), 5, undefined]) expect(cleanSource(bad)).toBeNull();
  });
});
