import { describe, expect, it } from "vitest";
import { branchProfileSchema, profileDraftToInput, profileToDraft, type BranchProfile } from "./profile";

const BRANCH_ID = "6f1c2c3e-8a4b-4c1d-9e2f-0a1b2c3d4e5f";

const profile: BranchProfile = {
  name: "Chilonzor",
  district: null,
  addressUz: "Bunyodkor 1",
  addressRu: null,
  addressEn: null,
  phone: "+998901234567",
  instagram: null,
  telegram: "@oltin",
  cuisines: ["uzbek"],
  features: ["terrace"],
  occasions: ["birthday"],
  priceLevel: 2,
  avgBillUzs: null,
  dressCode: null,
  aboutUz: "Yaxshi joy",
  aboutRu: null,
  aboutEn: null,
  perks: { birthday: "Bepul desert / Десерт в подарок", anniversary: { uz: "Shampan" } },
};

describe("admin branch profile", () => {
  it("round-trips a stored profile into valid action input", () => {
    const parsed = branchProfileSchema.parse(profileDraftToInput(BRANCH_ID, profileToDraft(profile)));
    expect(parsed.name).toBe("Chilonzor");
    expect(parsed.district).toBeNull();
    expect(parsed.priceLevel).toBe(2);
    expect(parsed.perks).toEqual({ birthday: { uz: "Bepul desert", ru: "Десерт в подарок" } });
  });

  it("cannot touch platform-only fields", () => {
    const input = { ...profileDraftToInput(BRANCH_ID, profileToDraft(profile)), slug: "hijack", staffChatId: -1, coverUrl: "https://x.test/a.jpg" };
    const parsed = branchProfileSchema.parse(input);
    expect(parsed).not.toHaveProperty("slug");
    expect(parsed).not.toHaveProperty("staffChatId");
    expect(parsed).not.toHaveProperty("coverUrl");
  });

  it("rejects invalid values with the platform rules", () => {
    const draft = profileToDraft(profile);
    expect(branchProfileSchema.safeParse(profileDraftToInput(BRANCH_ID, { ...draft, phone: "123" })).success).toBe(false);
    expect(branchProfileSchema.safeParse(profileDraftToInput(BRANCH_ID, { ...draft, name: " " })).success).toBe(false);
    expect(branchProfileSchema.safeParse(profileDraftToInput(BRANCH_ID, { ...draft, cuisines: ["martian"] })).success).toBe(false);
  });
});
