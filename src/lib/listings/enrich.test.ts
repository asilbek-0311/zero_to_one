import { describe, expect, it } from "vitest";
import { deriveTags, isEmpty, isHookahCandidate, missingTags } from "./enrich";

const place = (details: Record<string, unknown>, kind = "restaurant") => ({ kind, details });

describe("deriveTags", () => {
  it("reads terrace, wifi and halal from the open-data details", () => {
    expect(deriveTags(place({ outdoor_seating: "yes", internet_access: "wlan", "diet:halal": "yes" }))).toEqual({
      features: ["terrace", "wifi", "halal"],
      occasions: [],
    });
  });

  it("ignores negative, unknown and non-string values", () => {
    expect(deriveTags(place({ outdoor_seating: "no", internet_access: "wired", "diet:halal": true, smoking: "yes" }))).toEqual({
      features: [],
      occasions: [],
    });
  });

  it("accepts values in any case and with spaces", () => {
    expect(deriveTags(place({ outdoor_seating: " Yes ", internet_access: "WiFi" })).features).toEqual(["terrace", "wifi"]);
  });

  it("gives banquet halls birthday and family occasions", () => {
    expect(deriveTags(place({}, "banquet_hall"))).toEqual({ features: [], occasions: ["birthday", "family"] });
  });

  it("never publishes hookah from smoking alone", () => {
    expect(deriveTags(place({ smoking: "dedicated" })).features).not.toContain("hookah");
  });
});

describe("isHookahCandidate", () => {
  it("flags places with a smoking room", () => {
    expect(isHookahCandidate(place({ smoking: "yes" }))).toBe(true);
    expect(isHookahCandidate(place({ smoking: "isolated" }))).toBe(true);
  });

  it("skips non-smoking, outside-only and unknown", () => {
    expect(isHookahCandidate(place({ smoking: "no" }))).toBe(false);
    expect(isHookahCandidate(place({ smoking: "outside" }))).toBe(false);
    expect(isHookahCandidate(place({}))).toBe(false);
  });
});

describe("missingTags", () => {
  it("keeps only tags the branch does not have", () => {
    const result = missingTags({ features: ["wifi"], occasions: ["family"] }, { features: ["terrace", "wifi"], occasions: ["birthday", "family"] });
    expect(result).toEqual({ features: ["terrace"], occasions: ["birthday"] });
    expect(isEmpty(result)).toBe(false);
  });

  it("is empty when everything is already there", () => {
    expect(isEmpty(missingTags({ features: ["terrace"], occasions: [] }, { features: ["terrace"], occasions: [] }))).toBe(true);
  });
});
