import { describe, expect, it } from "vitest";
import { branchToDraft, draftToInput, perkToDraft } from "./branch-draft";
import type { PlatformBranch } from "./queries";
import { updateBranchSchema } from "./schemas";

const branch: PlatformBranch = {
  id: "6f1c2c3e-8a4b-4c1d-9e2f-0a1b2c3d4e5f",
  restaurantId: "7f1c2c3e-8a4b-4c1d-9e2f-0a1b2c3d4e5f",
  restaurantName: "Oltin",
  name: "Chilonzor",
  slug: "oltin-chilonzor",
  city: "Tashkent",
  district: null,
  addressUz: "Bunyodkor 1",
  addressRu: null,
  addressEn: null,
  lat: 41.28,
  lng: null,
  phone: "+998901234567",
  instagram: null,
  telegram: null,
  staffChatId: -1001234567890,
  staffChatTitle: null,
  bookingVia: "restaurant",
  cuisines: ["uzbek"],
  features: ["terrace"],
  occasions: ["birthday"],
  priceLevel: 2,
  avgBillUzs: null,
  hours: {},
  photos: ["https://x.uz/1.jpg", "https://x.uz/2.jpg"],
  coverUrl: null,
  menuUrl: null,
  aboutUz: null,
  aboutRu: null,
  aboutEn: null,
  dressCode: null,
  perks: { birthday: "Bepul desert / Десерт в подарок", anniversary: { uz: "Shampan" } },
  bookingSettings: {},
  status: "draft",
};

describe("perkToDraft", () => {
  it("splits legacy 'uz / ru' strings", () => {
    expect(perkToDraft("Bepul desert / Десерт в подарок")).toEqual({ uz: "Bepul desert", ru: "Десерт в подарок", en: "" });
  });

  it("keeps a plain legacy string as Uzbek", () => {
    expect(perkToDraft("Desert")).toEqual({ uz: "Desert", ru: "", en: "" });
  });

  it("fills missing locales", () => {
    expect(perkToDraft({ ru: "Шампанское" })).toEqual({ uz: "", ru: "Шампанское", en: "" });
    expect(perkToDraft(undefined)).toEqual({ uz: "", ru: "", en: "" });
  });
});

describe("branch form round trip", () => {
  it("produces valid action input from a stored branch", () => {
    const parsed = updateBranchSchema.parse(draftToInput(branch.id, branchToDraft(branch)));
    expect(parsed.staffChatId).toBe(-1001234567890);
    expect(parsed.lat).toBe(41.28);
    expect(parsed.lng).toBeNull();
    // Media is written by the uploader, so the form leaves cover and photos untouched.
    expect(parsed.photos).toBeUndefined();
    expect(parsed.coverUrl).toBeUndefined();
    expect(parsed.perks).toEqual({ birthday: { uz: "Bepul desert", ru: "Десерт в подарок" } });
  });

  it("parses typed numbers and rejects garbage", () => {
    const draft = { ...branchToDraft(branch), avgBillUzs: "250 000", lat: "41,3" };
    const parsed = updateBranchSchema.parse(draftToInput(branch.id, draft));
    expect(parsed.avgBillUzs).toBe(250000);
    expect(parsed.lat).toBe(41.3);
    expect(updateBranchSchema.safeParse(draftToInput(branch.id, { ...draft, staffChatId: "abc" })).success).toBe(false);
  });

  it("drops perks of occasions that are no longer offered", () => {
    const draft = { ...branchToDraft(branch), occasions: [] };
    expect(updateBranchSchema.parse(draftToInput(branch.id, draft)).perks).toEqual({});
  });
});
