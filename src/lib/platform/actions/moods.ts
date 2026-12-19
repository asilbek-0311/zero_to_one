"use server";

import { z } from "zod";
import { db } from "@/db/client";
import { MOODS } from "@/lib/restaurants/moods";
import { applyMoodTag } from "../mood-tags";
import type { PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result, revalidatePublic } from "./shared";

const setMoodSchema = z.object({
  branchId: z.uuid(),
  mood: z.enum(MOODS),
  on: z.boolean(),
});

/** Turn one mood on or off for a branch (/platform/moods). Platform admin only. */
export async function setBranchMoodAction(input: z.input<typeof setMoodSchema>): Promise<PlatformResult> {
  const parsed = setMoodSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { branchId, mood, on } = parsed.data;
  try {
    const slug = await applyMoodTag(db, branchId, mood, on);
    if (!slug) return result("not_found");
    revalidatePublic([slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "setBranchMood");
  }
}
