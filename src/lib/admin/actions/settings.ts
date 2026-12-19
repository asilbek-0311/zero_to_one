"use server";

import { and, count, eq, gt, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { BLOCKING_STATUSES, bookings, branches, diningTables, zones } from "@/db/schema";
import { bookingSettingsSchema } from "@/lib/booking-settings";
import { STAFF_LOCALE } from "@/lib/bookings/transition";
import { openingHoursSchema } from "@/lib/hours";
import { createBotApi } from "@/lib/telegram/bot-api";
import { groupTestAlertText } from "@/lib/telegram/bot/texts";
import { createGroupConnectLink } from "@/lib/telegram/group-connect";
import { loadBranchAccessById, type BranchAccess } from "../access";
import type { ActionResult } from "../types";
import { fail, forbidden, invalid, revalidateBranch } from "./shared";

/** Branch settings and floor setup. Manager and owner only (SPEC 3). */

const uuid = z.uuid();

async function managerAccess(branchId: string, needFloor = false): Promise<BranchAccess | null> {
  const access = await loadBranchAccessById(branchId);
  if (!access || !access.can.manage) return null;
  if (needFloor && !access.can.editFloor) return null;
  return access;
}

const settingsInput = z.object({ branchId: uuid, settings: bookingSettingsSchema });

export async function saveBookingSettings(input: z.input<typeof settingsInput>): Promise<ActionResult> {
  const parsed = settingsInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId);
  if (!access) return forbidden();
  try {
    await db.update(branches).set({ bookingSettings: parsed.data.settings }).where(eq(branches.id, access.branch.id));
  } catch (error) {
    return fail(error, "saveBookingSettings");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const hoursInput = z.object({ branchId: uuid, hours: openingHoursSchema });

export async function saveOpeningHours(input: z.input<typeof hoursInput>): Promise<ActionResult> {
  const parsed = hoursInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId);
  if (!access) return forbidden();
  try {
    await db.update(branches).set({ hours: parsed.data.hours }).where(eq(branches.id, access.branch.id));
  } catch (error) {
    return fail(error, "saveOpeningHours");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const zoneInput = z.object({
  branchId: uuid,
  zoneId: uuid.optional(),
  name: z.string().trim().min(1).max(60),
  sort: z.number().int().min(0).max(999).default(0),
});

export async function saveZone(input: z.input<typeof zoneInput>): Promise<ActionResult> {
  const parsed = zoneInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId, true);
  if (!access) return forbidden();
  const { zoneId, name, sort } = parsed.data;
  try {
    if (zoneId) {
      const updated = await db
        .update(zones)
        .set({ name, sort })
        .where(and(eq(zones.id, zoneId), eq(zones.branchId, access.branch.id)))
        .returning({ id: zones.id });
      if (updated.length === 0) return { ok: false, error: "not_found" };
    } else {
      await db.insert(zones).values({ branchId: access.branch.id, name, sort });
    }
  } catch (error) {
    return fail(error, "saveZone");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const zoneDeleteInput = z.object({ branchId: uuid, zoneId: uuid });

/** Tables in the zone stay, without a zone (FK is ON DELETE SET NULL). */
export async function deleteZone(input: z.input<typeof zoneDeleteInput>): Promise<ActionResult> {
  const parsed = zoneDeleteInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId, true);
  if (!access) return forbidden();
  try {
    await db.delete(zones).where(and(eq(zones.id, parsed.data.zoneId), eq(zones.branchId, access.branch.id)));
  } catch (error) {
    return fail(error, "deleteZone");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const coord = z.number().int().min(0).max(1000);

const tableInput = z
  .object({
    branchId: uuid,
    tableId: uuid.optional(),
    label: z.string().trim().min(1).max(12),
    zoneId: uuid.nullable(),
    seatsMin: z.number().int().min(1).max(100),
    seatsMax: z.number().int().min(1).max(100),
    shape: z.enum(["round", "rect"]),
    x: coord,
    y: coord,
    w: z.number().int().min(20).max(400),
    h: z.number().int().min(20).max(400),
    isActive: z.boolean(),
  })
  .refine((t) => t.seatsMin <= t.seatsMax, { path: ["seatsMin"] });

export async function saveTable(input: z.input<typeof tableInput>): Promise<ActionResult> {
  const parsed = tableInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId, true);
  if (!access) return forbidden();
  const { tableId, label, zoneId, seatsMin, seatsMax, shape, x, y, w, h, isActive } = parsed.data;
  const values = { label, zoneId, seatsMin, seatsMax, shape, x, y, w, h, isActive };
  try {
    if (values.zoneId) {
      const [zone] = await db
        .select({ id: zones.id })
        .from(zones)
        .where(and(eq(zones.id, values.zoneId), eq(zones.branchId, access.branch.id)));
      if (!zone) return invalid();
    }
    if (tableId) {
      const updated = await db
        .update(diningTables)
        .set(values)
        .where(and(eq(diningTables.id, tableId), eq(diningTables.branchId, access.branch.id)))
        .returning({ id: diningTables.id });
      if (updated.length === 0) return { ok: false, error: "not_found" };
    } else {
      await db.insert(diningTables).values({ ...values, branchId: access.branch.id });
    }
  } catch (error) {
    return fail(error, "saveTable");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const tableDeleteInput = z.object({ branchId: uuid, tableId: uuid });

/** Refused while the table holds current or future bookings: deactivate it instead. */
export async function deleteTable(input: z.input<typeof tableDeleteInput>): Promise<ActionResult> {
  const parsed = tableDeleteInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId, true);
  if (!access) return forbidden();
  try {
    const [held] = await db
      .select({ n: count() })
      .from(bookings)
      .where(
        and(
          eq(bookings.tableId, parsed.data.tableId),
          inArray(bookings.status, [...BLOCKING_STATUSES]),
          gt(bookings.blockedUntil, new Date()),
        ),
      );
    if (held.n > 0) return { ok: false, error: "table_has_bookings" };
    await db
      .delete(diningTables)
      .where(and(eq(diningTables.id, parsed.data.tableId), eq(diningTables.branchId, access.branch.id)));
  } catch (error) {
    return fail(error, "deleteTable");
  }
  revalidateBranch(access.branch.slug);
  return { ok: true };
}

const branchOnlyInput = z.object({ branchId: uuid });

export interface GroupConnectLinkData {
  url: string;
  expiresAt: string;
}

/** Generate a 1-click Telegram `startgroup` link that binds a group to this branch. */
export async function createBranchGroupConnectLink(
  input: z.input<typeof branchOnlyInput>,
): Promise<ActionResult<GroupConnectLinkData>> {
  const parsed = branchOnlyInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId);
  if (!access) return forbidden();

  const botUsername = process.env.TELEGRAM_BOT_USERNAME;
  if (!botUsername) return fail(new Error("TELEGRAM_BOT_USERNAME is not set"), "createBranchGroupConnectLink");

  try {
    const link = await createGroupConnectLink(db, { branchId: access.branch.id, botUsername });
    return { ok: true, data: { url: link.url, expiresAt: link.expiresAt.toISOString() } };
  } catch (error) {
    return fail(error, "createBranchGroupConnectLink");
  }
}

/** Send a test message to the branch's connected Telegram group. */
export async function sendBranchGroupTestAlert(input: z.input<typeof branchOnlyInput>): Promise<ActionResult> {
  const parsed = branchOnlyInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId);
  if (!access) return forbidden();
  if (access.branch.staffChatId === null) return { ok: false, error: "no_telegram" };

  try {
    const bot = createBotApi();
    await bot.sendMessage(
      access.branch.staffChatId,
      groupTestAlertText(STAFF_LOCALE, {
        restaurantName: access.branch.restaurantName,
        branchName: access.branch.name,
      }),
      { parseMode: "HTML" },
    );
    return { ok: true };
  } catch (error) {
    return fail(error, "sendBranchGroupTestAlert");
  }
}

/** Disconnect the branch's Telegram group. Incoming bookings still reach `/admin` and Joyband ops. */
export async function disconnectBranchGroup(input: z.input<typeof branchOnlyInput>): Promise<ActionResult> {
  const parsed = branchOnlyInput.safeParse(input);
  if (!parsed.success) return invalid();
  const access = await managerAccess(parsed.data.branchId);
  if (!access) return forbidden();

  try {
    await db
      .update(branches)
      .set({ staffChatId: null, staffChatTitle: null })
      .where(eq(branches.id, access.branch.id));
  } catch (error) {
    return fail(error, "disconnectBranchGroup");
  }
  revalidateBranch(access.branch.slug);
  revalidatePath("/platform", "layout");
  return { ok: true };
}
