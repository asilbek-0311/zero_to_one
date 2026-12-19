"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { branches, restaurants } from "@/db/schema";
import {
  branchBookingSettingsSchema,
  branchHoursSchema,
  createBranchSchema,
  setStatusSchema,
  updateBranchSchema,
} from "../schemas";
import type { PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result, revalidatePublic } from "./shared";

/** Branch actions. Platform admin only; each one re-checks the DB user. */

async function branchSlug(branchId: string): Promise<string | null> {
  const [row] = await db.select({ slug: branches.slug }).from(branches).where(eq(branches.id, branchId)).limit(1);
  return row?.slug ?? null;
}

export async function createBranchAction(
  input: z.input<typeof createBranchSchema>,
): Promise<PlatformResult<{ id: string }>> {
  const parsed = createBranchSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const [restaurant] = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.id, parsed.data.restaurantId))
      .limit(1);
    if (!restaurant) return result("not_found");
    const [row] = await db
      .insert(branches)
      .values({ ...parsed.data, status: "draft" })
      .returning({ id: branches.id });
    revalidatePublic();
    return { ok: true, data: { id: row.id } };
  } catch (error) {
    return fail(error, "createBranch");
  }
}

export async function updateBranchAction(input: z.input<typeof updateBranchSchema>): Promise<PlatformResult> {
  const parsed = updateBranchSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { branchId, ...values } = parsed.data;

  try {
    const before = await branchSlug(branchId);
    if (!before) return result("not_found");
    await db.update(branches).set(values).where(eq(branches.id, branchId));
    revalidatePublic([before, values.slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "updateBranch");
  }
}

export async function setBranchStatusAction(input: z.input<typeof setStatusSchema>): Promise<PlatformResult> {
  const parsed = setStatusSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const updated = await db
      .update(branches)
      .set({ status: parsed.data.status })
      .where(eq(branches.id, parsed.data.id))
      .returning({ slug: branches.slug });
    if (updated.length === 0) return result("not_found");
    revalidatePublic([updated[0].slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "setBranchStatus");
  }
}

export async function saveBranchHoursAction(input: z.input<typeof branchHoursSchema>): Promise<PlatformResult> {
  const parsed = branchHoursSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const updated = await db
      .update(branches)
      .set({ hours: parsed.data.hours })
      .where(eq(branches.id, parsed.data.branchId))
      .returning({ slug: branches.slug });
    if (updated.length === 0) return result("not_found");
    revalidatePublic([updated[0].slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "saveBranchHours");
  }
}

/** Merges the given settings over what is stored; absent keys keep the branch value or the default. */
export async function saveBranchBookingSettingsAction(
  input: z.input<typeof branchBookingSettingsSchema>,
): Promise<PlatformResult> {
  const parsed = branchBookingSettingsSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const [row] = await db
      .select({ slug: branches.slug, bookingSettings: branches.bookingSettings })
      .from(branches)
      .where(eq(branches.id, parsed.data.branchId))
      .limit(1);
    if (!row) return result("not_found");
    await db
      .update(branches)
      .set({ bookingSettings: { ...row.bookingSettings, ...parsed.data.settings } })
      .where(eq(branches.id, parsed.data.branchId));
    revalidatePublic([row.slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "saveBranchBookingSettings");
  }
}
