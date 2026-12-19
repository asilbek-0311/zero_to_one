"use server";

import { and, count, eq, gt, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { BLOCKING_STATUSES, bookings, branches, diningTables, zones } from "@/db/schema";
import { deleteTableSchema, deleteZoneSchema, tableBatchSchema, tableSchema, zoneSchema } from "../schemas";
import { layoutBatch } from "../table-batch";
import type { PlatformResult } from "../types";
import { fail, requirePlatformAdmin, result } from "./shared";

/** Zones and tables of any branch. Platform admin only; each action re-checks the DB user. */

async function branchExists(branchId: string): Promise<boolean> {
  const [row] = await db.select({ id: branches.id }).from(branches).where(eq(branches.id, branchId)).limit(1);
  return Boolean(row);
}

async function zoneInBranch(zoneId: string | null, branchId: string): Promise<boolean> {
  if (!zoneId) return true;
  const [zone] = await db
    .select({ id: zones.id })
    .from(zones)
    .where(and(eq(zones.id, zoneId), eq(zones.branchId, branchId)))
    .limit(1);
  return Boolean(zone);
}

function refresh(): void {
  revalidatePath("/platform", "layout");
  revalidatePath("/admin", "layout");
}

export async function saveZoneAction(input: z.input<typeof zoneSchema>): Promise<PlatformResult> {
  const parsed = zoneSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { branchId, zoneId, name, sort } = parsed.data;

  try {
    if (!(await branchExists(branchId))) return result("not_found");
    if (zoneId) {
      const updated = await db
        .update(zones)
        .set({ name, sort })
        .where(and(eq(zones.id, zoneId), eq(zones.branchId, branchId)))
        .returning({ id: zones.id });
      if (updated.length === 0) return result("not_found");
    } else {
      await db.insert(zones).values({ branchId, name, sort });
    }
  } catch (error) {
    return fail(error, "saveZone");
  }
  refresh();
  return { ok: true };
}

/** Tables in the zone stay, without a zone (FK is ON DELETE SET NULL). */
export async function deleteZoneAction(input: z.input<typeof deleteZoneSchema>): Promise<PlatformResult> {
  const parsed = deleteZoneSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  try {
    await db.delete(zones).where(and(eq(zones.id, parsed.data.zoneId), eq(zones.branchId, parsed.data.branchId)));
  } catch (error) {
    return fail(error, "deleteZone");
  }
  refresh();
  return { ok: true };
}

export async function saveTableAction(input: z.input<typeof tableSchema>): Promise<PlatformResult> {
  const parsed = tableSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { branchId, tableId, ...values } = parsed.data;

  try {
    if (!(await branchExists(branchId))) return result("not_found");
    if (!(await zoneInBranch(values.zoneId, branchId))) return result("invalid");
    if (tableId) {
      const updated = await db
        .update(diningTables)
        .set(values)
        .where(and(eq(diningTables.id, tableId), eq(diningTables.branchId, branchId)))
        .returning({ id: diningTables.id });
      if (updated.length === 0) return result("not_found");
    } else {
      const [{ n }] = await db.select({ n: count() }).from(diningTables).where(eq(diningTables.branchId, branchId));
      const [cell] = layoutBatch({ prefix: "", from: 1, count: 1 }, n);
      await db.insert(diningTables).values({ ...values, branchId, x: cell.x, y: cell.y });
    }
  } catch (error) {
    return fail(error, "saveTable");
  }
  refresh();
  return { ok: true };
}

export async function createTablesBatchAction(
  input: z.input<typeof tableBatchSchema>,
): Promise<PlatformResult<{ created: number }>> {
  const parsed = tableBatchSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
  const { branchId, zoneId, prefix, from, count: howMany, seatsMin, seatsMax, shape } = parsed.data;

  try {
    if (!(await branchExists(branchId))) return result("not_found");
    if (!(await zoneInBranch(zoneId, branchId))) return result("invalid");
    const [{ n }] = await db.select({ n: count() }).from(diningTables).where(eq(diningTables.branchId, branchId));
    const cells = layoutBatch({ prefix, from, count: howMany }, n);
    await db.insert(diningTables).values(
      cells.map((cell) => ({ branchId, zoneId, label: cell.label, seatsMin, seatsMax, shape, x: cell.x, y: cell.y })),
    );
    refresh();
    return { ok: true, data: { created: cells.length } };
  } catch (error) {
    return fail(error, "createTablesBatch");
  }
}

/** Refused while the table holds current or future bookings: deactivate it instead. */
export async function deleteTableAction(input: z.input<typeof deleteTableSchema>): Promise<PlatformResult> {
  const parsed = deleteTableSchema.safeParse(input);
  if (!parsed.success) return result("invalid");
  if (!(await requirePlatformAdmin())) return result("forbidden");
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
    if (held.n > 0) return result("table_has_bookings");
    await db
      .delete(diningTables)
      .where(and(eq(diningTables.id, parsed.data.tableId), eq(diningTables.branchId, parsed.data.branchId)));
  } catch (error) {
    return fail(error, "deleteTable");
  }
  refresh();
  return { ok: true };
}
