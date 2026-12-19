"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { memberships } from "@/db/schema";
import { createStaffInvite, inviteDeepLink, revokeStaffInvite } from "@/lib/auth/staff-invites";
import { loadBranchAccessById } from "../access";
import type { ActionResult } from "../types";
import { fail, forbidden, invalid, revalidateBranch } from "./shared";

const uuid = z.uuid();

const createInviteSchema = z.object({
  branchId: uuid,
  role: z.enum(["manager", "host"]),
  allBranches: z.boolean().default(false),
});

export interface CreatedInviteData {
  url: string;
  expiresAt: string;
}

/** Owner creates a one-time Telegram deep-link invite for a manager or host. */
export async function createStaffInviteAction(
  input: z.input<typeof createInviteSchema>,
): Promise<ActionResult<CreatedInviteData>> {
  const parsed = createInviteSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await loadBranchAccessById(parsed.data.branchId);
  if (!access || !access.can.manageTeam) return forbidden();

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) return fail(new Error("TELEGRAM_BOT_USERNAME is not set"), "createStaffInviteAction");

  try {
    const invite = await createStaffInvite(db, {
      restaurantId: access.branch.restaurantId,
      branchIds: parsed.data.allBranches ? [] : [access.branch.id],
      role: parsed.data.role,
      createdByUserId: access.userId,
    });
    revalidateBranch(access.branch.slug);
    return {
      ok: true,
      data: {
        url: inviteDeepLink(botUsername, invite.token),
        expiresAt: invite.expiresAt.toISOString(),
      },
    };
  } catch (error) {
    return fail(error, "createStaffInviteAction");
  }
}

const revokeInviteSchema = z.object({ branchId: uuid, inviteId: uuid });

export async function revokeStaffInviteAction(input: z.input<typeof revokeInviteSchema>): Promise<ActionResult> {
  const parsed = revokeInviteSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await loadBranchAccessById(parsed.data.branchId);
  if (!access || !access.can.manageTeam) return forbidden();

  try {
    await revokeStaffInvite(db, { inviteId: parsed.data.inviteId, restaurantId: access.branch.restaurantId });
  } catch (error) {
    return fail(error, "revokeStaffInviteAction");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const memberStatusSchema = z.object({
  branchId: uuid,
  membershipId: uuid,
  status: z.enum(["active", "disabled"]),
});

/** Owner enables or disables a manager/host membership (never an owner or self). */
export async function setMemberStatusAction(input: z.input<typeof memberStatusSchema>): Promise<ActionResult> {
  const parsed = memberStatusSchema.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await loadBranchAccessById(parsed.data.branchId);
  if (!access || !access.can.manageTeam) return forbidden();

  try {
    const [target] = await db
      .select({ id: memberships.id, userId: memberships.userId, role: memberships.role })
      .from(memberships)
      .where(and(eq(memberships.id, parsed.data.membershipId), eq(memberships.restaurantId, access.branch.restaurantId)))
      .limit(1);
    if (!target) return { ok: false, error: "not_found" };
    if (target.userId === access.userId || target.role === "owner") return forbidden();

    await db
      .update(memberships)
      .set({ status: parsed.data.status })
      .where(eq(memberships.id, target.id));
  } catch (error) {
    return fail(error, "setMemberStatusAction");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}
