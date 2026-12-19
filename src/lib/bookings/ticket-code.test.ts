import { describe, expect, it } from "vitest";
import { bookingNumber, directionsLinks, maskPhone } from "./ticket-code";

describe("bookingNumber", () => {
  it("produces a stable 4-digit reservation number from a UUID", () => {
    const a = bookingNumber("0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b");
    const b = bookingNumber("0b5e8f0c-7a39-4a3a-9b1e-2f6f1d2c3a4b");
    expect(a).toBe(b);
    expect(a).toMatch(/^\d{4}$/);
    expect(Number(a)).toBeGreaterThanOrEqual(1000);
    expect(Number(a)).toBeLessThanOrEqual(9999);
  });

  it("handles malformed input safely", () => {
    expect(bookingNumber("")).toBe("0000");
  });
});

describe("maskPhone", () => {
  it("masks an Uzbekistan E.164 phone number", () => {
    expect(maskPhone("+998901234567")).toBe("+998 … 45 67");
  });

  it("masks other international phone numbers", () => {
    expect(maskPhone("+14155550199")).toBe("… 01 99");
  });

  it("returns null for empty or too-short values", () => {
    expect(maskPhone(null)).toBeNull();
    expect(maskPhone("12345")).toBeNull();
  });
});

describe("directionsLinks", () => {
  it("prefers exact coordinates when both lat and lng are given", () => {
    const links = directionsLinks({ lat: 41.3111, lng: 69.2797, address: "Amir Temur 1" });
    expect(links).toEqual({
      yandex: "https://yandex.uz/maps/?pt=69.2797,41.3111&z=17&l=map",
      google: "https://www.google.com/maps/search/?api=1&query=41.3111,69.2797",
    });
  });

  it("falls back to text search when coordinates are missing", () => {
    const links = directionsLinks({ lat: null, lng: null, restaurantName: "Bahor", address: "Tashkent" });
    expect(links?.yandex).toBe("https://yandex.uz/maps/?text=Bahor%2C%20Tashkent");
    expect(links?.google).toBe("https://www.google.com/maps/search/?api=1&query=Bahor%2C%20Tashkent");
  });

  it("returns null when neither coordinates nor address exist", () => {
    expect(directionsLinks({})).toBeNull();
  });
});
