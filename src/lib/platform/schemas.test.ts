import { describe, expect, it } from "vitest";
import {
  createBranchSchema,
  createRestaurantSchema,
  inviteOwnerSchema,
  memberStatusSchema,
  parseRestaurantFilters,
  setStatusSchema,
  tableBatchSchema,
  tableSchema,
  updateBranchSchema,
  updateRestaurantSchema,
} from "./schemas";

const ID = "6f1c2c3e-8a4b-4c1d-9e2f-0a1b2c3d4e5f";

const branchInput = {
  branchId: ID,
  name: "Chilonzor",
  slug: "oltin-chilonzor",
  city: "Tashkent",
  district: "",
  addressUz: " Bunyodkor 1 ",
  addressRu: null,
  addressEn: undefined,
  lat: 41.28,
  lng: 69.2,
  phone: "+998 (90) 123-45-67",
  instagram: "",
  telegram: "",
  staffChatId: -1001234567890,
  cuisines: ["uzbek", "uzbek", "grill"],
  features: [],
  occasions: ["birthday"],
  priceLevel: 2,
  avgBillUzs: 250000,
  coverUrl: "",
  menuUrl: "https://example.com/menu.pdf",
  photos: ["https://example.com/1.jpg"],
  aboutUz: "",
  aboutRu: "",
  aboutEn: "",
  dressCode: "",
  perks: { birthday: { uz: "Bepul desert", ru: "", en: "" } },
};

describe("createRestaurantSchema", () => {
  it("accepts a name and a valid slug, defaulting isDemo to false", () => {
    const parsed = createRestaurantSchema.parse({ name: " Oltin ", slug: "oltin" });
    expect(parsed).toEqual({ name: "Oltin", slug: "oltin", isDemo: false });
  });

  it("normalises slug case and whitespace", () => {
    expect(createRestaurantSchema.parse({ name: "Oltin", slug: " Oltin-1 " }).slug).toBe("oltin-1");
  });

  it.each(["", "a", "oltin--x", "olt in", "ош"])("rejects slug %j", (slug) => {
    expect(createRestaurantSchema.safeParse({ name: "Oltin", slug }).success).toBe(false);
  });

  it("rejects an empty name", () => {
    expect(createRestaurantSchema.safeParse({ name: "  ", slug: "oltin" }).success).toBe(false);
  });
});

describe("updateRestaurantSchema", () => {
  const base = { restaurantId: ID, name: "Oltin", slug: "oltin", isDemo: false };

  it("turns empty optional text into null", () => {
    const parsed = updateRestaurantSchema.parse({ ...base, logoUrl: "", descriptionUz: "  ", descriptionRu: "Ресторан" });
    expect(parsed.logoUrl).toBeNull();
    expect(parsed.descriptionUz).toBeNull();
    expect(parsed.descriptionRu).toBe("Ресторан");
  });

  it("accepts only https logo links", () => {
    expect(updateRestaurantSchema.safeParse({ ...base, logoUrl: "http://x.uz/logo.png" }).success).toBe(false);
    expect(updateRestaurantSchema.safeParse({ ...base, logoUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(updateRestaurantSchema.safeParse({ ...base, logoUrl: "https://x.uz/logo.png" }).success).toBe(true);
  });

  it("requires a uuid id", () => {
    expect(updateRestaurantSchema.safeParse({ ...base, restaurantId: "1" }).success).toBe(false);
  });
});

describe("setStatusSchema", () => {
  it("accepts the enum values only", () => {
    expect(setStatusSchema.safeParse({ id: ID, status: "published" }).success).toBe(true);
    expect(setStatusSchema.safeParse({ id: ID, status: "live" }).success).toBe(false);
  });
});

describe("createBranchSchema", () => {
  it("needs restaurant, name, slug and city", () => {
    expect(createBranchSchema.safeParse({ restaurantId: ID, name: "A", slug: "a-b", city: "Tashkent" }).success).toBe(true);
    expect(createBranchSchema.safeParse({ restaurantId: ID, name: "A", slug: "a-b", city: "" }).success).toBe(false);
  });
});

describe("updateBranchSchema", () => {
  it("normalises a full branch form", () => {
    const parsed = updateBranchSchema.parse(branchInput);
    expect(parsed.district).toBeNull();
    expect(parsed.addressUz).toBe("Bunyodkor 1");
    expect(parsed.addressEn).toBeNull();
    expect(parsed.phone).toBe("+998901234567");
    expect(parsed.cuisines).toEqual(["uzbek", "grill"]);
    expect(parsed.coverUrl).toBeNull();
    expect(parsed.perks).toEqual({ birthday: { uz: "Bepul desert" } });
  });

  it("accepts uploaded media paths and leaves absent media untouched", () => {
    const media = "/api/media/restaurants/11111111-1111-4111-8111-111111111111/branches/22222222-2222-4222-8222-222222222222/44444444-4444-4444-8444-444444444444.webp";
    const parsed = updateBranchSchema.parse({ ...branchInput, coverUrl: undefined, photos: undefined, menuUrl: media });
    expect(parsed.menuUrl).toBe(media);
    expect(parsed.coverUrl).toBeUndefined();
    expect(parsed.photos).toBeUndefined();
    expect(updateBranchSchema.safeParse({ ...branchInput, photos: [media] }).success).toBe(true);
    expect(updateBranchSchema.safeParse({ ...branchInput, menuUrl: "/api/media/../x" }).success).toBe(false);
  });

  it("drops perks with no text", () => {
    const parsed = updateBranchSchema.parse({ ...branchInput, perks: { birthday: { uz: "", ru: " ", en: "" } } });
    expect(parsed.perks).toEqual({});
  });

  it.each([
    ["unknown cuisine", { cuisines: ["martian"] }],
    ["unknown perk occasion", { perks: { wedding: { uz: "x" } } }],
    ["bad phone", { phone: "12345" }],
    ["latitude out of range", { lat: 91 }],
    ["price level out of range", { priceLevel: 5 }],
    ["zero chat id", { staffChatId: 0 }],
    ["fractional chat id", { staffChatId: 1.5 }],
    ["non-https photo", { photos: ["http://x.uz/1.jpg"] }],
    ["NaN bill", { avgBillUzs: Number.NaN }],
  ])("rejects %s", (_label, patch) => {
    expect(updateBranchSchema.safeParse({ ...branchInput, ...patch }).success).toBe(false);
  });
});

describe("table schemas", () => {
  const table = { branchId: ID, label: "T1", zoneId: null, seatsMin: 2, seatsMax: 4, shape: "rect", isActive: true };

  it("requires seatsMin <= seatsMax", () => {
    expect(tableSchema.safeParse(table).success).toBe(true);
    expect(tableSchema.safeParse({ ...table, seatsMin: 6 }).success).toBe(false);
  });

  it("caps a batch at 50 tables", () => {
    const batch = { branchId: ID, zoneId: null, prefix: "T", from: 1, count: 50, seatsMin: 2, seatsMax: 4, shape: "round" };
    expect(tableBatchSchema.safeParse(batch).success).toBe(true);
    expect(tableBatchSchema.safeParse({ ...batch, count: 51 }).success).toBe(false);
    expect(tableBatchSchema.safeParse({ ...batch, seatsMin: 5 }).success).toBe(false);
  });
});

describe("team schemas", () => {
  it("never takes a role from the client for owner invites", () => {
    expect(inviteOwnerSchema.parse({ restaurantId: ID, role: "host" })).toEqual({ restaurantId: ID });
  });

  it("only toggles between active and disabled", () => {
    expect(memberStatusSchema.safeParse({ restaurantId: ID, membershipId: ID, status: "disabled" }).success).toBe(true);
    expect(memberStatusSchema.safeParse({ restaurantId: ID, membershipId: ID, status: "invited" }).success).toBe(false);
  });
});

describe("parseRestaurantFilters", () => {
  it("keeps known values", () => {
    expect(parseRestaurantFilters({ status: "draft", demo: "hide", q: "  oltin " })).toEqual({
      status: "draft",
      demo: "hide",
      q: "oltin",
    });
  });

  it("ignores unknown or repeated values", () => {
    expect(parseRestaurantFilters({ status: "live", demo: "yes", q: ["a", "b"] })).toEqual({ status: null, demo: null, q: "a" });
    expect(parseRestaurantFilters({})).toEqual({ status: null, demo: null, q: "" });
  });

  it("caps the search length", () => {
    expect(parseRestaurantFilters({ q: "x".repeat(200) }).q).toHaveLength(80);
  });
});
