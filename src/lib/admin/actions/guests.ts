"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { guests } from "@/db/schema";
import { loadBranchAccessById } from "../access";
import type { ActionResult } from "../types";
import { fail, forbidden, invalid, revalidateBranch } from "./shared";

const guestSchema = z.object({
  branchId: z.uuid(),
  guestId: z.uuid(),
  notes: z.string().trim().max(2000),
  allergies: z.string().trim().max(500),
  tags: z.array(z.string().trim().min(1).max(30)).max(12),
});

/** Host-level: notes, allergies and tags on a guest of this branch's restaurant. */
export async function updateGuest(input: z.input<typeof guestSchema>): Promise<ActionResult> {
  const parsed = guestSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await loadBranchAccessById(parsed.data.branchId);
  if (!access) return forbidden();
  try {
    const updated = await db
      .update(guests)
      .set({
        notes: parsed.data.notes || null,
        allergies: parsed.data.allergies || null,
        tags: [...new Set(parsed.data.tags.map((t) => t.toLowerCase()))],
      })
      // The restaurant check keeps a guest id from another restaurant out.
      .where(and(eq(guests.id, parsed.data.guestId), eq(guests.restaurantId, access.branch.restaurantId)))
      .returning({ id: guests.id });
    if (updated.length === 0) return { ok: false, error: "not_found" };
  } catch (error) {
    return fail(error, "updateGuest");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}
