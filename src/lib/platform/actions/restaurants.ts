"use server";

import { and, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { BLOCKING_STATUSES, bookings, branches, restaurants, users } from "@/db/schema";
import { createRestaurantSchema, localeSchema, setStatusSchema, updateRestaurantSchema } from "../schemas";
import type { PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result, revalidatePublic } from "./shared";

/** Restaurant (brand) actions. Platform admin only; each one re-checks the DB user. */

export async function createRestaurantAction(
  input: z.input<typeof createRestaurantSchema>,
): Promise<PlatformResult<{ id: string }>> {
  const parsed = createRestaurantSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const [row] = await db
      .insert(restaurants)
      .values({ ...parsed.data, status: "draft" })
      .returning({ id: restaurants.id });
    revalidatePublic();
    return { ok: true, data: { id: row.id } };
  } catch (error) {
    return fail(error, "createRestaurant");
  }
}

export async function updateRestaurantAction(input: z.input<typeof updateRestaurantSchema>): Promise<PlatformResult> {
  const parsed = updateRestaurantSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { restaurantId, ...values } = parsed.data;

  try {
    const updated = await db
      .update(restaurants)
      .set(values)
      .where(eq(restaurants.id, restaurantId))
      .returning({ id: restaurants.id });
    if (updated.length === 0) return result("not_found");
    const branchRows = await db
      .select({ slug: branches.slug })
      .from(branches)
      .where(eq(branches.restaurantId, restaurantId));
    revalidatePublic(branchRows.map((b) => b.slug));
    return { ok: true };
  } catch (error) {
    return fail(error, "updateRestaurant");
  }
}

/** Publish, hide or return to draft. Branches keep their own status; both must be published to be listed. */
export async function setRestaurantStatusAction(input: z.input<typeof setStatusSchema>): Promise<PlatformResult> {
  const parsed = setStatusSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const updated = await db
      .update(restaurants)
      .set({ status: parsed.data.status })
      .where(eq(restaurants.id, parsed.data.id))
      .returning({ id: restaurants.id });
    if (updated.length === 0) return result("not_found");
    const branchRows = await db
      .select({ slug: branches.slug })
      .from(branches)
      .where(eq(branches.restaurantId, parsed.data.id));
    revalidatePublic(branchRows.map((b) => b.slug));
    return { ok: true };
  } catch (error) {
    return fail(error, "setRestaurantStatus");
  }
}

const deleteRestaurantSchema = z.object({ restaurantId: z.uuid() });

/**
 * Permanently delete a restaurant and its branches. Refuses if any branch
 * still has active/upcoming blocking bookings (hide it instead).
 */
export async function deleteRestaurantAction(
  input: z.input<typeof deleteRestaurantSchema>,
): Promise<PlatformResult> {
  const parsed = deleteRestaurantSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const branchRows = await db
      .select({ id: branches.id, slug: branches.slug })
      .from(branches)
      .where(eq(branches.restaurantId, parsed.data.restaurantId));

    if (branchRows.length > 0) {
      const [active] = await db
        .select({ id: bookings.id })
        .from(bookings)
        .where(
          and(
            inArray(bookings.branchId, branchRows.map((b) => b.id)),
            inArray(bookings.status, [...BLOCKING_STATUSES]),
            gt(bookings.blockedUntil, new Date()),
          ),
        )
        .limit(1);
      if (active) return result("has_bookings");
    }

    const deleted = await db
      .delete(restaurants)
      .where(eq(restaurants.id, parsed.data.restaurantId))
      .returning({ id: restaurants.id });
    if (deleted.length === 0) return result("not_found");
    revalidatePublic(branchRows.map((b) => b.slug));
    return { ok: true };
  } catch (error) {
    return fail(error, "deleteRestaurant");
  }
}

/** The admin's own interface language (users.locale). */
export async function setPlatformLocaleAction(locale: string): Promise<PlatformResult> {
  const parsed = localeSchema.safeParse(locale);
  if (!parsed.success) return result("invalid");
  const admin = await requirePlatformAdmin();
  if (!admin) return result("forbidden");
  try {
    await db.update(users).set({ locale: parsed.data }).where(eq(users.id, admin.id));
  } catch (error) {
    return fail(error, "setPlatformLocale");
  }
  return { ok: true };
}
