import { describe, expect, it } from "vitest";
import { bookingDeepLink, draftStatusPath, parseDraftInput } from "./draft";

const valid = {
  slug: "bahor-bistro-mirobod",
  date: "2026-12-21",
  time: "19:30",
  party: "4",
  name: "  Aziza ",
  occasion: "birthday",
  note: "",
  website: "",
};

describe("parseDraftInput", () => {
  it("accepts a valid form and normalises values", () => {
    expect(parseDraftInput(valid)).toEqual({
      slug: "bahor-bistro-mirobod",
      date: "2026-12-21",
      time: "19:30",
      party: 4,
      name: "Aziza",
      occasion: "birthday",
      website: "",
    });
  });

  it("keeps a clean campaign name and drops anything else", () => {
    expect(parseDraftInput({ ...valid, from: " Instagram " })?.from).toBe("instagram");
    expect(parseDraftInput({ ...valid, from: "<script>" })).toMatchObject({ name: "Aziza", from: undefined });
    expect(parseDraftInput({ ...valid, from: 7 })?.from).toBeUndefined();
  });

  it("treats empty optional fields as missing", () => {
    expect(parseDraftInput({ ...valid, occasion: "" })?.occasion).toBeUndefined();
  });

  it("rejects a filled honeypot", () => {
    expect(parseDraftInput({ ...valid, website: "http://spam.example" })).toBeNull();
  });

  it.each([
    ["slug", "../etc"],
    ["date", "2026-02-30"],
    ["time", "25:00"],
    ["party", "0"],
    ["party", "1000"],
    ["name", "   "],
    ["occasion", "wedding"],
    ["note", "x".repeat(301)],
  ])("rejects bad %s", (field, value) => {
    expect(parseDraftInput({ ...valid, [field]: value })).toBeNull();
  });

  it("rejects non-objects", () => {
    expect(parseDraftInput(null)).toBeNull();
    expect(parseDraftInput("x")).toBeNull();
  });
});

describe("links", () => {
  it("builds the bot deep link with the bk_ prefix", () => {
    expect(bookingDeepLink("JoybandBot", "abc_DEF-123")).toBe("https://t.me/JoybandBot?start=bk_abc_DEF-123");
  });

  it("scopes the status path to the booking", () => {
    expect(draftStatusPath("b-1")).toBe("/api/bookings/b-1/status");
  });
});
