import { z } from "zod";

/**
 * Restaurant image rules shared by the browser (pre-checks) and the server
 * (the real checks). Pure and client-safe: no storage or database imports.
 *
 * Objects live in a private bucket under
 * `restaurants/<restaurantId>/branches/<branchId>/<uuid>.<ext>` and are
 * served through `/api/media/<key>`; the database stores that path.
 */

export const IMAGE_KINDS = ["cover", "photo", "logo", "menu"] as const;
export type ImageKind = (typeof IMAGE_KINDS)[number];

export const IMAGE_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
} as const;
export type ImageContentType = keyof typeof IMAGE_TYPES;
export type ImageExtension = (typeof IMAGE_TYPES)[ImageContentType];

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTOS = 30;
/** Longest edge the browser resizes to before upload. */
export const MAX_IMAGE_EDGE = 2000;

export const MEDIA_ROUTE = "/api/media/";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const EXT = Object.values(IMAGE_TYPES).join("|");
const KEY_PATTERN = new RegExp(`^restaurants/(${UUID})/branches/(${UUID})/${UUID}\\.(${EXT})$`);

const CONTENT_TYPE_BY_EXT: Record<ImageExtension, ImageContentType> = Object.fromEntries(
  Object.entries(IMAGE_TYPES).map(([type, ext]) => [ext, type]),
) as Record<ImageExtension, ImageContentType>;

export function isImageContentType(value: string): value is ImageContentType {
  return Object.hasOwn(IMAGE_TYPES, value);
}

export function extensionFor(contentType: ImageContentType): ImageExtension {
  return IMAGE_TYPES[contentType];
}

export interface MediaKeyParts {
  restaurantId: string;
  branchId: string;
  ext: ImageExtension;
}

/** A new, unguessable object key. `id` is injectable for tests. */
export function buildMediaKey(parts: MediaKeyParts, id: string = crypto.randomUUID()): string {
  return `restaurants/${parts.restaurantId}/branches/${parts.branchId}/${id}.${parts.ext}`.toLowerCase();
}

/** The parsed key, or null for anything that is not one of our image keys. */
export function parseMediaKey(key: string): (MediaKeyParts & { contentType: ImageContentType }) | null {
  const match = KEY_PATTERN.exec(key);
  if (!match) return null;
  const ext = match[3] as ImageExtension;
  return { restaurantId: match[1], branchId: match[2], ext, contentType: CONTENT_TYPE_BY_EXT[ext] };
}

/** True when the key belongs to this branch (the only keys a branch may attach or delete). */
export function keyBelongsTo(key: string, restaurantId: string, branchId: string): boolean {
  const parts = parseMediaKey(key);
  return parts !== null && parts.restaurantId === restaurantId.toLowerCase() && parts.branchId === branchId.toLowerCase();
}

export function mediaUrlFor(key: string): string {
  return `${MEDIA_ROUTE}${key}`;
}

/** The object key behind one of our media URLs, or null (external https links have none). */
export function mediaKeyFromUrl(url: string | null | undefined): string | null {
  if (!url || !url.startsWith(MEDIA_ROUTE)) return null;
  const key = url.slice(MEDIA_ROUTE.length);
  return parseMediaKey(key) ? key : null;
}

/** Stored image values: an uploaded media path or an external https link. */
export function isImageUrl(value: string): boolean {
  return mediaKeyFromUrl(value) !== null || /^https:\/\/\S+$/.test(value);
}

/** Absolute URL for Open Graph and JSON-LD. */
export function absoluteImageUrl(url: string, origin: string): string {
  return url.startsWith("/") ? `${origin}${url}` : url;
}

export type ImageCheck = { ok: true; contentType: ImageContentType } | { ok: false; error: "type" | "size" };

/** Content type and size check, used before upload and again on the server. */
export function checkImage(contentType: string, size: number): ImageCheck {
  if (!isImageContentType(contentType)) return { ok: false, error: "type" };
  if (!Number.isInteger(size) || size <= 0 || size > MAX_IMAGE_BYTES) return { ok: false, error: "size" };
  return { ok: true, contentType };
}

const uuid = z.uuid();
const kind = z.enum(IMAGE_KINDS);
const mediaKey = z.string().max(300).refine((k) => parseMediaKey(k) !== null, { message: "key" });
const imageUrl = z.string().trim().max(500).refine(isImageUrl, { message: "url" });

export const requestImageUploadSchema = z.object({
  branchId: uuid,
  kind,
  contentType: z.enum(Object.keys(IMAGE_TYPES) as [ImageContentType, ...ImageContentType[]]),
  size: z.number().int().min(1).max(MAX_IMAGE_BYTES),
});

export const attachImageSchema = z.object({ branchId: uuid, kind, key: mediaKey });

export const removeImageSchema = z.object({ branchId: uuid, kind, url: imageUrl });

export const reorderPhotosSchema = z.object({
  branchId: uuid,
  photos: z.array(imageUrl).max(MAX_PHOTOS),
});

export type MediaErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid"
  | "too_many"
  | "upload_missing"
  | "not_configured"
  | "unknown";

export type MediaResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: MediaErrorCode };

export interface UploadTicket {
  key: string;
  url: string;
  headers: Record<string, string>;
}

/** Keys of the same restaurant (a logo may have been uploaded from another branch). */
export function keyInRestaurant(key: string, restaurantId: string): boolean {
  return parseMediaKey(key)?.restaurantId === restaurantId.toLowerCase();
}

/** Same set of photos, new order: no additions, drops or duplicates. */
export function isPermutation(current: readonly string[], next: readonly string[]): boolean {
  if (current.length !== next.length || new Set(next).size !== next.length) return false;
  const have = new Set(current);
  return next.every((p) => have.has(p));
}
