import { describe, expect, it } from "vitest";
import { orderCards, pickFeatured, type RankableCard } from "./ranking";

const card = (id: string, over: Partial<RankableCard> = {}): RankableCard => ({
  id,
  bookingVia: "joyband",
  coverUrl: null,
  lat: null,
  lng: null,
  ...over,
});

const ids = (cards: readonly RankableCard[]) => cards.map((c) => c.id);

describe("orderCards", () => {
  it("puts partners first, then places with photos, keeping the rest in order", () => {
    const cards = [card("a"), card("b", { coverUrl: "/b.jpg" }), card("c", { bookingVia: "restaurant" }), card("d")];
    expect(ids(orderCards(cards, null))).toEqual(["c", "b", "a", "d"]);
  });

  it("sorts by distance near me, places without coordinates last", () => {
    const origin = { lat: 41.31, lng: 69.28 };
    const cards = [
      card("far", { lat: 41.4, lng: 69.4 }),
      card("none", { bookingVia: "restaurant" }),
      card("near", { lat: 41.311, lng: 69.281 }),
    ];
    expect(ids(orderCards(cards, origin))).toEqual(["near", "far", "none"]);
  });

  it("does not change the input", () => {
    const cards = [card("a"), card("b", { bookingVia: "restaurant" })];
    orderCards(cards, null);
    expect(ids(cards)).toEqual(["a", "b"]);
  });
});

describe("pickFeatured", () => {
  it("takes partners with photos first, then other places with photos, up to the limit", () => {
    const cards = [
      card("plain"),
      card("photo", { coverUrl: "/p.jpg" }),
      card("p1", { bookingVia: "restaurant", coverUrl: "/1.jpg" }),
      card("p2", { bookingVia: "restaurant", coverUrl: "/2.jpg" }),
    ];
    expect(ids(pickFeatured(cards, 3))).toEqual(["p1", "p2", "photo"]);
  });

  it("never features a place without a real photo, even a partner", () => {
    expect(pickFeatured([card("plain"), card("partner", { bookingVia: "restaurant" })], 8)).toEqual([]);
  });
});
