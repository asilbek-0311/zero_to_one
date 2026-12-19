"use server";

import { and, eq, gt, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { BLOCKING_STATUSES, bookings, branches, restaurants } from "@/db/schema";
import { STAFF_LOCALE } from "@/lib/bookings/transition";
import { createBotApi } from "@/lib/telegram/bot-api";
import { groupTestAlertText } from "@/lib/telegram/bot/texts";
import { createGroupConnectLink } from "@/lib/telegram/group-connect";
import {
  branchBookingSettingsSchema,
  branchHoursSchema,
  createBranchSchema,
  setStatusSchema,
  updateBranchSchema,
} from "../schemas";
import type { CreatedInvite, PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result, revalidatePublic } from "./shared";

/** Branch actions. Platform admin only; each one re-checks the DB user. */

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
    const [before] = await db
      .select({ slug: branches.slug, staffChatId: branches.staffChatId })
      .from(branches)
      .where(eq(branches.id, branchId))
      .limit(1);
    if (!before) return result("not_found");
    const staffChatChanged = before.staffChatId !== values.staffChatId;
    await db
      .update(branches)
      .set({
        ...values,
        ...(staffChatChanged ? { staffChatTitle: null } : {}),
      })
      .where(eq(branches.id, branchId));
    revalidatePublic([before.slug, values.slug]);
    revalidatePath("/admin", "layout");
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

const deleteBranchSchema = z.object({ branchId: z.uuid() });

/**
 * Permanently delete a branch. Refuses if the branch still has active/upcoming
 * blocking bookings (hide it instead).
 */
export async function deleteBranchAction(input: z.input<typeof deleteBranchSchema>): Promise<PlatformResult> {
  const parsed = deleteBranchSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const [active] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(
        and(
          eq(bookings.branchId, parsed.data.branchId),
          inArray(bookings.status, [...BLOCKING_STATUSES]),
          gt(bookings.blockedUntil, new Date()),
        ),
      )
      .limit(1);
    if (active) return result("has_bookings");

    const deleted = await db
      .delete(branches)
      .where(eq(branches.id, parsed.data.branchId))
      .returning({ slug: branches.slug });
    if (deleted.length === 0) return result("not_found");
    revalidatePublic([deleted[0].slug]);
    return { ok: true };
  } catch (error) {
    return fail(error, "deleteBranch");
  }
}

const branchIdOnlySchema = z.object({ branchId: z.uuid() });

/** Generate a 1-click Telegram `startgroup` link for a branch (valid 24h). */
export async function createPlatformGroupConnectLinkAction(
  input: z.input<typeof branchIdOnlySchema>,
): Promise<PlatformResult<CreatedInvite>> {
  const parsed = branchIdOnlySchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) return result("not_configured");

  try {
    const [branch] = await db
      .select({ id: branches.id })
      .from(branches)
      .where(eq(branches.id, parsed.data.branchId))
      .limit(1);
    if (!branch) return result("not_found");

    const link = await createGroupConnectLink(db, { branchId: branch.id, botUsername });
    return { ok: true, data: { url: link.url, expiresAt: link.expiresAt.getTime() } };
  } catch (error) {
    return fail(error, "createPlatformGroupConnectLink");
  }
}

/** Send a live test alert to the branch's connected Telegram group. */
export async function sendPlatformGroupTestAction(
  input: z.input<typeof branchIdOnlySchema>,
): Promise<PlatformResult> {
  const parsed = branchIdOnlySchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const [row] = await db
      .select({
        branchName: branches.name,
        staffChatId: branches.staffChatId,
        restaurantName: restaurants.name,
      })
      .from(branches)
      .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
      .where(eq(branches.id, parsed.data.branchId))
      .limit(1);
    if (!row) return result("not_found");
    if (row.staffChatId === null) return result("invalid");

    const bot = createBotApi();
    await bot.sendMessage(
      row.staffChatId,
      groupTestAlertText(STAFF_LOCALE, { restaurantName: row.restaurantName, branchName: row.branchName }),
      { parseMode: "HTML" },
    );
    return { ok: true };
  } catch (error) {
    return fail(error, "sendPlatformGroupTest");
  }
}

/** Disconnect the branch's Telegram group. */
export async function disconnectPlatformBranchGroupAction(
  input: z.input<typeof branchIdOnlySchema>,
): Promise<PlatformResult> {
  const parsed = branchIdOnlySchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const updated = await db
      .update(branches)
      .set({ staffChatId: null, staffChatTitle: null })
      .where(eq(branches.id, parsed.data.branchId))
      .returning({ slug: branches.slug });
    if (updated.length === 0) return result("not_found");
    revalidatePublic([updated[0].slug]);
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error, "disconnectPlatformBranchGroup");
  }
}

const bookingViaSchema = z.object({
  branchId: z.uuid(),
  bookingVia: z.enum(["restaurant", "joyband"]),
});

/** Switch a branch between self-managed (`restaurant`) and concierge (`joyband`). */
export async function setBranchBookingViaAction(
  input: z.input<typeof bookingViaSchema>,
): Promise<PlatformResult> {
  const parsed = bookingViaSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");

  try {
    const updated = await db
      .update(branches)
      .set({ bookingVia: parsed.data.bookingVia })
      .where(eq(branches.id, parsed.data.branchId))
      .returning({ slug: branches.slug });
    if (updated.length === 0) return result("not_found");
    revalidatePublic([updated[0].slug]);
    revalidatePath("/admin", "layout");
    return { ok: true };
  } catch (error) {
    return fail(error, "setBranchBookingVia");
  }
}
