"use server";

import { and, eq, lt, sql } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { branches, restaurants } from "@/db/schema";
import { getAuthContext } from "@/lib/admin/access";
import { canManageBranch, hasPermission, isPlatformAdmin, roleAtBranch } from "@/lib/auth/permissions";
import { branchTag, RESTAURANTS_TAG } from "@/lib/restaurants/queries";
import { createUploadUrl, deleteObject, headObject, StorageNotConfiguredError } from "@/lib/storage/s3";
import { canEditBranchImage } from "./permissions";
import {
  attachImageSchema,
  buildMediaKey,
  extensionFor,
  isPermutation,
  keyBelongsTo,
  keyInRestaurant,
  MAX_IMAGE_BYTES,
  MAX_PHOTOS,
  mediaKeyFromUrl,
  mediaUrlFor,
  parseMediaKey,
  removeImageSchema,
  reorderPhotosSchema,
  requestImageUploadSchema,
  type ImageKind,
  type MediaErrorCode,
  type MediaResult,
  type UploadTicket,
} from "./rules";

/**
 * Branch images: presigned upload, then attach the uploaded key to the
 * branch (cover, photos, menu) or its restaurant (logo). Allowed for
 * platform admins and for owners/managers of the branch (see
 * ./permissions). Every action re-reads the session and loads the branch
 * from the database; ids in the input are lookup keys only.
 */

interface MediaBranch {
  id: string;
  slug: string;
  restaurantId: string;
  coverUrl: string | null;
  menuUrl: string | null;
  photos: string[];
  logoUrl: string | null;
}

const err = (error: MediaErrorCode): MediaResult<never> => ({ ok: false, error });

async function authorize(branchId: string, kind: ImageKind): Promise<MediaBranch | MediaErrorCode> {
  const ctx = await getAuthContext();
  if (!ctx) return "forbidden";
  const [branch] = await db
    .select({
      id: branches.id,
      slug: branches.slug,
      restaurantId: branches.restaurantId,
      coverUrl: branches.coverUrl,
      menuUrl: branches.menuUrl,
      photos: branches.photos,
      logoUrl: restaurants.logoUrl,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(eq(branches.id, branchId))
    .limit(1);
  // One answer for "missing" and "not yours", so branch ids do not leak.
  if (!branch) return "forbidden";
  const role = roleAtBranch(ctx, branch);
  const allowed = canEditBranchImage(
    {
      isPlatformAdmin: isPlatformAdmin(ctx.user),
      role,
      can: role ? { manage: canManageBranch(ctx, branch), editFloor: hasPermission(ctx, branch, "editFloor") } : null,
    },
    kind,
  );
  return allowed ? branch : "forbidden";
}

function failure(error: unknown, where: string): MediaResult<never> {
  if (error instanceof StorageNotConfiguredError) return err("not_configured");
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`[media] ${where} failed`, { name });
  return err("unknown");
}

function refresh(branch: MediaBranch): void {
  updateTag(RESTAURANTS_TAG);
  updateTag(branchTag(branch.slug));
  revalidatePath("/platform", "layout");
  revalidatePath(`/admin/b/${branch.slug}`, "layout");
}

/** Best effort: the database no longer points at it; an orphan costs only storage. */
async function dropObject(url: string | null, branch: MediaBranch, kind: ImageKind): Promise<void> {
  const key = mediaKeyFromUrl(url);
  if (!key) return;
  const ours = kind === "logo" ? keyInRestaurant(key, branch.restaurantId) : keyBelongsTo(key, branch.restaurantId, branch.id);
  if (!ours) return;
  try {
    await deleteObject(key);
  } catch (error) {
    console.error("[media] delete failed", { name: error instanceof Error ? error.name : typeof error });
  }
}

export async function requestImageUpload(
  input: z.input<typeof requestImageUploadSchema>,
): Promise<MediaResult<UploadTicket>> {
  const parsed = requestImageUploadSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  try {
    const branch = await authorize(parsed.data.branchId, parsed.data.kind);
    if (typeof branch === "string") return err(branch);
    if (parsed.data.kind === "photo" && branch.photos.length >= MAX_PHOTOS) return err("too_many");
    const key = buildMediaKey({
      restaurantId: branch.restaurantId,
      branchId: branch.id,
      ext: extensionFor(parsed.data.contentType),
    });
    const target = await createUploadUrl({ key, contentType: parsed.data.contentType, maxBytes: parsed.data.size });
    return { ok: true, data: { key, url: target.url, headers: target.headers } };
  } catch (error) {
    return failure(error, "requestImageUpload");
  }
}

/** Check the uploaded object really is there, an image and within the limit. */
async function verifyUpload(key: string): Promise<MediaErrorCode | null> {
  const info = await headObject(key);
  if (!info) return "upload_missing";
  const expected = parseMediaKey(key)?.contentType;
  if (info.size <= 0 || info.size > MAX_IMAGE_BYTES || info.contentType !== expected) {
    await deleteObject(key);
    return "invalid";
  }
  return null;
}

export async function attachImage(input: z.input<typeof attachImageSchema>): Promise<MediaResult<{ url: string }>> {
  const parsed = attachImageSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const { kind, key } = parsed.data;
  try {
    const branch = await authorize(parsed.data.branchId, kind);
    if (typeof branch === "string") return err(branch);
    if (!keyBelongsTo(key, branch.restaurantId, branch.id)) return err("forbidden");
    const problem = await verifyUpload(key);
    if (problem) return err(problem);

    const url = mediaUrlFor(key);
    if (kind === "photo") {
      const updated = await db
        .update(branches)
        .set({ photos: sql`array_append(${branches.photos}, ${url})` })
        .where(and(eq(branches.id, branch.id), lt(sql`cardinality(${branches.photos})`, MAX_PHOTOS)))
        .returning({ id: branches.id });
      if (updated.length === 0) {
        await deleteObject(key);
        return err("too_many");
      }
    } else if (kind === "logo") {
      await db.update(restaurants).set({ logoUrl: url }).where(eq(restaurants.id, branch.restaurantId));
      if (branch.logoUrl !== url) await dropObject(branch.logoUrl, branch, kind);
    } else {
      const column = kind === "cover" ? { coverUrl: url } : { menuUrl: url };
      await db.update(branches).set(column).where(eq(branches.id, branch.id));
      const previous = kind === "cover" ? branch.coverUrl : branch.menuUrl;
      if (previous !== url) await dropObject(previous, branch, kind);
    }
    refresh(branch);
    return { ok: true, data: { url } };
  } catch (error) {
    return failure(error, "attachImage");
  }
}

/** Detach an image (uploaded or an external link); uploaded objects are deleted too. */
export async function removeImage(input: z.input<typeof removeImageSchema>): Promise<MediaResult> {
  const parsed = removeImageSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  const { kind, url } = parsed.data;
  try {
    const branch = await authorize(parsed.data.branchId, kind);
    if (typeof branch === "string") return err(branch);

    if (kind === "photo") {
      if (!branch.photos.includes(url)) return err("not_found");
      await db
        .update(branches)
        .set({ photos: sql`array_remove(${branches.photos}, ${url})` })
        .where(eq(branches.id, branch.id));
    } else if (kind === "logo") {
      if (branch.logoUrl !== url) return err("not_found");
      await db.update(restaurants).set({ logoUrl: null }).where(eq(restaurants.id, branch.restaurantId));
    } else {
      const current = kind === "cover" ? branch.coverUrl : branch.menuUrl;
      if (current !== url) return err("not_found");
      await db
        .update(branches)
        .set(kind === "cover" ? { coverUrl: null } : { menuUrl: null })
        .where(eq(branches.id, branch.id));
    }
    await dropObject(url, branch, kind);
    refresh(branch);
    return { ok: true };
  } catch (error) {
    return failure(error, "removeImage");
  }
}

export async function reorderPhotos(input: z.input<typeof reorderPhotosSchema>): Promise<MediaResult> {
  const parsed = reorderPhotosSchema.safeParse(input);
  if (!parsed.success) return err("invalid");
  try {
    const branch = await authorize(parsed.data.branchId, "photo");
    if (typeof branch === "string") return err(branch);
    if (!isPermutation(branch.photos, parsed.data.photos)) return err("invalid");
    await db.update(branches).set({ photos: parsed.data.photos }).where(eq(branches.id, branch.id));
    refresh(branch);
    return { ok: true };
  } catch (error) {
    return failure(error, "reorderPhotos");
  }
}
