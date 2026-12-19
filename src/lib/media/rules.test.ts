import { describe, expect, it } from "vitest";
import {
  absoluteImageUrl,
  attachImageSchema,
  buildMediaKey,
  checkImage,
  extensionFor,
  isImageUrl,
  isPermutation,
  keyBelongsTo,
  keyInRestaurant,
  MAX_IMAGE_BYTES,
  mediaKeyFromUrl,
  mediaUrlFor,
  parseMediaKey,
  removeImageSchema,
  reorderPhotosSchema,
  requestImageUploadSchema,
} from "./rules";

const R = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const OTHER = "33333333-3333-4333-8333-333333333333";
const ID = "44444444-4444-4444-8444-444444444444";

describe("media keys", () => {
  it("builds the restaurants/<r>/branches/<b>/<uuid>.<ext> scheme", () => {
    expect(buildMediaKey({ restaurantId: R, branchId: B, ext: "webp" }, ID)).toBe(
      `restaurants/${R}/branches/${B}/${ID}.webp`,
    );
  });

  it("generates a fresh uuid per key", () => {
    const a = buildMediaKey({ restaurantId: R, branchId: B, ext: "jpg" });
    const b = buildMediaKey({ restaurantId: R, branchId: B, ext: "jpg" });
    expect(a).not.toBe(b);
    expect(parseMediaKey(a)).not.toBeNull();
  });

  it("parses its own keys and maps the extension back to a content type", () => {
    expect(parseMediaKey(`restaurants/${R}/branches/${B}/${ID}.png`)).toEqual({
      restaurantId: R,
      branchId: B,
      ext: "png",
      contentType: "image/png",
    });
  });

  it.each([
    `restaurants/${R}/branches/${B}/${ID}.svg`,
    `restaurants/${R}/branches/${B}/${ID}.webp/../x`,
    `restaurants/${R}/branches/${B}/../${ID}.webp`,
    `restaurants/${R}/${ID}.webp`,
    `probe/${ID}.webp`,
    `/restaurants/${R}/branches/${B}/${ID}.webp`,
    "",
  ])("rejects %s", (key) => {
    expect(parseMediaKey(key)).toBeNull();
  });

  it("scopes keys to their branch and restaurant", () => {
    const key = buildMediaKey({ restaurantId: R, branchId: B, ext: "webp" }, ID);
    expect(keyBelongsTo(key, R, B)).toBe(true);
    expect(keyBelongsTo(key, R, OTHER)).toBe(false);
    expect(keyBelongsTo(key, OTHER, B)).toBe(false);
    expect(keyInRestaurant(key, R)).toBe(true);
    expect(keyInRestaurant(key, OTHER)).toBe(false);
  });

  it("round-trips keys through media URLs", () => {
    const key = buildMediaKey({ restaurantId: R, branchId: B, ext: "avif" }, ID);
    expect(mediaUrlFor(key)).toBe(`/api/media/${key}`);
    expect(mediaKeyFromUrl(mediaUrlFor(key))).toBe(key);
    expect(mediaKeyFromUrl("https://example.com/a.jpg")).toBeNull();
    expect(mediaKeyFromUrl("/api/media/../secret")).toBeNull();
    expect(mediaKeyFromUrl(null)).toBeNull();
  });
});

describe("image values", () => {
  it("accepts uploaded media paths and https links only", () => {
    expect(isImageUrl(mediaUrlFor(`restaurants/${R}/branches/${B}/${ID}.jpg`))).toBe(true);
    expect(isImageUrl("https://cdn.example.com/x.jpg")).toBe(true);
    expect(isImageUrl("http://cdn.example.com/x.jpg")).toBe(false);
    expect(isImageUrl("javascript:alert(1)")).toBe(false);
    expect(isImageUrl("/api/media/nope")).toBe(false);
  });

  it("makes relative media URLs absolute for OG/JSON-LD", () => {
    expect(absoluteImageUrl("/api/media/k", "https://joyband.uz")).toBe("https://joyband.uz/api/media/k");
    expect(absoluteImageUrl("https://x.test/a.jpg", "https://joyband.uz")).toBe("https://x.test/a.jpg");
  });
});

describe("content type and size", () => {
  it.each(["image/jpeg", "image/png", "image/webp", "image/avif"])("allows %s", (type) => {
    expect(checkImage(type, 1000)).toEqual({ ok: true, contentType: type });
  });

  it.each(["image/svg+xml", "image/gif", "text/html", "application/pdf", ""])("rejects %s", (type) => {
    expect(checkImage(type, 1000)).toEqual({ ok: false, error: "type" });
  });

  it("enforces 1 byte to 5 MB", () => {
    expect(checkImage("image/webp", MAX_IMAGE_BYTES).ok).toBe(true);
    expect(checkImage("image/webp", MAX_IMAGE_BYTES + 1)).toEqual({ ok: false, error: "size" });
    expect(checkImage("image/webp", 0)).toEqual({ ok: false, error: "size" });
    expect(checkImage("image/webp", 1.5)).toEqual({ ok: false, error: "size" });
  });

  it("maps content types to extensions", () => {
    expect(extensionFor("image/jpeg")).toBe("jpg");
    expect(extensionFor("image/webp")).toBe("webp");
  });
});

describe("action schemas", () => {
  it("validates upload requests", () => {
    const ok = { branchId: B, kind: "cover", contentType: "image/webp", size: 1024 };
    expect(requestImageUploadSchema.safeParse(ok).success).toBe(true);
    expect(requestImageUploadSchema.safeParse({ ...ok, kind: "banner" }).success).toBe(false);
    expect(requestImageUploadSchema.safeParse({ ...ok, contentType: "image/svg+xml" }).success).toBe(false);
    expect(requestImageUploadSchema.safeParse({ ...ok, size: MAX_IMAGE_BYTES + 1 }).success).toBe(false);
    expect(requestImageUploadSchema.safeParse({ ...ok, branchId: "nope" }).success).toBe(false);
  });

  it("only attaches keys of our shape", () => {
    const key = `restaurants/${R}/branches/${B}/${ID}.webp`;
    expect(attachImageSchema.safeParse({ branchId: B, kind: "photo", key }).success).toBe(true);
    expect(attachImageSchema.safeParse({ branchId: B, kind: "photo", key: "other/file.webp" }).success).toBe(false);
  });

  it("removes and reorders only valid image values", () => {
    expect(removeImageSchema.safeParse({ branchId: B, kind: "photo", url: "https://x.test/a.jpg" }).success).toBe(true);
    expect(removeImageSchema.safeParse({ branchId: B, kind: "photo", url: "ftp://x" }).success).toBe(false);
    expect(reorderPhotosSchema.safeParse({ branchId: B, photos: Array(31).fill("https://x.test/a.jpg") }).success).toBe(false);
  });
});

describe("isPermutation", () => {
  it("accepts a reorder of the same set", () => {
    expect(isPermutation(["a", "b", "c"], ["c", "a", "b"])).toBe(true);
  });
  it("rejects additions, drops and duplicates", () => {
    expect(isPermutation(["a", "b"], ["a", "b", "c"])).toBe(false);
    expect(isPermutation(["a", "b"], ["a"])).toBe(false);
    expect(isPermutation(["a", "b"], ["a", "a"])).toBe(false);
    expect(isPermutation(["a", "b"], ["a", "x"])).toBe(false);
  });
});
