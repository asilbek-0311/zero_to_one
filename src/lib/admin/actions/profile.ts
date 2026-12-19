"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { db } from "@/db/client";
import { branches } from "@/db/schema";
import { branchTag, RESTAURANTS_TAG } from "@/lib/restaurants/queries";
import { loadBranchAccessById } from "../access";
import { branchProfileSchema, type BranchProfileInput } from "../profile";
import type { ActionResult } from "../types";
import { fail, forbidden, invalid, revalidateBranch } from "./shared";

/** The branch's guest-facing profile. Manager and owner only (SPEC 3); images go through lib/media/actions. */
export async function saveBranchProfile(input: BranchProfileInput): Promise<ActionResult> {
  const parsed = branchProfileSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const { branchId, ...values } = parsed.data;
  const access = await loadBranchAccessById(branchId);
  if (!access || !access.can.manage) return forbidden();
  try {
    await db.update(branches).set(values).where(eq(branches.id, access.branch.id));
  } catch (error) {
    return fail(error, "saveBranchProfile");
  }
  updateTag(RESTAURANTS_TAG);
  updateTag(branchTag(access.branch.slug));
  revalidatePath("/platform", "layout");
  revalidateBranch(access.branch.slug);
  return { ok: true };
}
