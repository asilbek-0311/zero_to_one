"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { memberships, restaurants } from "@/db/schema";
import { createStaffInvite, inviteDeepLink, revokeStaffInvite } from "@/lib/auth/staff-invites";
import { inviteOwnerSchema, memberStatusSchema, revokeInviteSchema } from "../schemas";
import type { CreatedInvite, PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result } from "./shared";

/**
 * Owner onboarding. The invite is the same one-time Telegram deep link the
 * owners use for their staff (`/start invite_<token>`), with role `owner`
 * and no branch restriction (owners cover every branch).
 */

function refresh(): void {
  revalidatePath("/platform", "layout");
}

export async function inviteOwnerAction(input: z.input<typeof inviteOwnerSchema>): Promise<PlatformResult<CreatedInvite>> {
  const parsed = inviteOwnerSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  const admin = await requirePlatformAdmin();
  if (!admin) return result("forbidden");

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) return result("not_configured");

  try {
    const [restaurant] = await db
      .select({ id: restaurants.id })
      .from(restaurants)
      .where(eq(restaurants.id, parsed.data.restaurantId))
      .limit(1);
    if (!restaurant) return result("not_found");
    const invite = await createStaffInvite(db, {
      restaurantId: restaurant.id,
      branchIds: [],
      role: "owner",
      createdByUserId: admin.id,
    });
    refresh();
    return { ok: true, data: { url: inviteDeepLink(botUsername, invite.token), expiresAt: invite.expiresAt.getTime() } };
  } catch (error) {
    return fail(error, "inviteOwner");
  }
}

export async function revokeInviteAction(input: z.input<typeof revokeInviteSchema>): Promise<PlatformResult> {
  const parsed = revokeInviteSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  try {
    const revoked = await revokeStaffInvite(db, parsed.data);
    if (!revoked) return result("not_found");
  } catch (error) {
    return fail(error, "revokeInvite");
  }
  refresh();
  return { ok: true };
}

/** Disable or re-enable any membership of the restaurant, owners included. */
export async function setMembershipStatusAction(input: z.input<typeof memberStatusSchema>): Promise<PlatformResult> {
  const parsed = memberStatusSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  try {
    const updated = await db
      .update(memberships)
      .set({ status: parsed.data.status })
      .where(
        and(
          eq(memberships.id, parsed.data.membershipId),
          eq(memberships.restaurantId, parsed.data.restaurantId),
        ),
      )
      .returning({ userId: memberships.userId });
    if (updated.length === 0) return result("not_found");
  } catch (error) {
    return fail(error, "setMembershipStatus");
  }
  refresh();
  revalidatePath("/admin", "layout");
  return { ok: true };
}
