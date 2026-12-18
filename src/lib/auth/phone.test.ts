import { describe, expect, it } from "vitest";
import { normalizePhone } from "./phone";

describe("normalizePhone", () => {
  it.each([
    ["998901234567", "+998901234567"], // Telegram contact format
    ["+998901234567", "+998901234567"],
    ["+998 90 123-45-67", "+998901234567"],
    ["(90) 123 45 67", "+998901234567"],
    ["901234567", "+998901234567"],
    ["00998901234567", "+998901234567"],
    ["  +998 (71) 200-00-00 ", "+998712000000"],
    ["+79161234567", "+79161234567"],
    ["79161234567", "+79161234567"],
  ])("normalises %s -> %s", (raw, expected) => {
    expect(normalizePhone(raw)).toBe(expected);
  });

  it.each([
    "",
    "abc",
    "+99890123456", // Uzbek, too short
    "+9989012345678", // Uzbek, too long
    "12345",
    "+0123456789",
    "+1234567890123456",
    "+998 90 123 45 67 ext 2",
  ])("rejects %s", (raw) => {
    expect(normalizePhone(raw)).toBeNull();
  });
});
