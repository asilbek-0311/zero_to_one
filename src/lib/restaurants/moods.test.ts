import { describe, expect, it } from "vitest";
import { availableMoods, closesLate, hasMoodTag, matchesMood, moodLabelKey, moodTag, type MoodCard } from "./moods";

const place = (over: Partial<MoodCard> = {}): MoodCard => ({ features: [], occasions: [], hours: {}, hoursKnown: false, ...over });

describe("closesLate", () => {
  it("is true when any day runs past midnight", () => {
    expect(closesLate({ fri: [{ open: "18:00", close: "02:00" }] })).toBe(true);
    expect(closesLate({ sat: [{ open: "12:00", close: "00:00" }] })).toBe(true);
  });

  it("is false for usual dinner hours", () => {
    expect(closesLate({ mon: [{ open: "10:00", close: "23:00" }] })).toBe(false);
    expect(closesLate({})).toBe(false);
  });
});

describe("matchesMood", () => {
  it("uses occasions and features the restaurant set", () => {
    expect(matchesMood(place({ occasions: ["anniversary"] }), "date-night")).toBe(true);
    expect(matchesMood(place({ features: ["kids-room"] }), "family")).toBe(true);
    expect(matchesMood(place({ occasions: ["birthday"] }), "friends")).toBe(true);
    expect(matchesMood(place({ features: ["rooftop"] }), "terrace")).toBe(true);
    expect(matchesMood(place(), "live-music")).toBe(false);
  });

  it("derives open late only from real hours", () => {
    const late = { sun: [{ open: "18:00", close: "03:00" }] };
    expect(matchesMood(place({ hours: late, hoursKnown: true }), "open-late")).toBe(true);
    expect(matchesMood(place({ hours: late, hoursKnown: false }), "open-late")).toBe(false);
    expect(matchesMood(place({ features: ["open-late"] }), "open-late")).toBe(true);
  });
});

describe("availableMoods", () => {
  it("lists only moods with enough places, with counts, in fixed order", () => {
    const cards = [
      place({ features: ["live-music"] }),
      place({ features: ["live-music"], occasions: ["family"] }),
      place({ features: ["live-music"] }),
      place({ occasions: ["family"] }),
    ];
    expect(availableMoods(cards, 2)).toEqual([
      { mood: "family", count: 2 },
      { mood: "live-music", count: 3 },
    ]);
    expect(availableMoods(cards, 3)).toEqual([{ mood: "live-music", count: 3 }]);
  });
});

describe("moodLabelKey", () => {
  it("points at the existing taxonomy labels", () => {
    expect(moodLabelKey("date-night")).toBe("occasion.date-night");
    expect(moodLabelKey("terrace")).toBe("feature.terrace");
  });
});

describe("moodTag", () => {
  it("names the one column value a mood toggle writes", () => {
    expect(moodTag("date-night")).toEqual({ column: "occasions", value: "date-night" });
    expect(moodTag("open-late")).toEqual({ column: "features", value: "open-late" });
  });
});

describe("hasMoodTag", () => {
  it("is true only for the tag the toggle writes, not for related tags", () => {
    expect(hasMoodTag(place({ occasions: ["date-night"] }), "date-night")).toBe(true);
    expect(hasMoodTag(place({ occasions: ["anniversary"] }), "date-night")).toBe(false);
  });
});
