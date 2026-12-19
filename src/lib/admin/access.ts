import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/db/client";
import { branches, restaurants } from "@/db/schema";
import { getAuthContext as readAuthContext, getCurrentUser as readCurrentUser } from "@/lib/auth/session";
import {
  accessibleBranchIds,
  canAccessBranch,
  canManageBranch,
  hasPermission,
  roleAtBranch,
  type AuthContext,
} from "@/lib/auth/permissions";
import type { BookingSettings } from "@/lib/booking-settings";
import type { OpeningHours } from "@/lib/hours";
import { resolveAdminLocale, type AdminLocale } from "./i18n";
import type { AdminRole, BranchSummary } from "./types";

/**
 * Data access for the staff app. Every function re-checks the session and
 * the user's role at the branch loaded from the database; ids or slugs from
 * the request are only ever lookup keys.
 */

const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/;

/**
 * Session reads for the staff app. The shared helpers compare the session
 * expiry with `new Date()`; `connection()` first marks the render as
 * request-time so Cache Components does not flag the clock read.
 */
export async function getCurrentUser(): ReturnType<typeof readCurrentUser> {
  await connection();
  return readCurrentUser();
}

export async function getAuthContext(): ReturnType<typeof readAuthContext> {
  await connection();
  return readAuthContext();
}

export const getAdminLocale = cache(async (): Promise<AdminLocale> => {
  const user = await getCurrentUser();
  return resolveAdminLocale(user?.locale);
});

export interface StaffBranch {
  id: string;
  slug: string;
  name: string;
  district: string | null;
  restaurantId: string;
  restaurantName: string;
  restaurantSlug: string;
  staffChatId: number | null;
  staffChatTitle: string | null;
  bookingVia: "restaurant" | "joyband";
  bookingSettings: Partial<BookingSettings>;
  hours: OpeningHours;
}

export interface BranchCapabilities {
  manage: boolean;
  editFloor: boolean;
  seeSpend: boolean;
  manageTeam: boolean;
}

export interface BranchAccess {
  ctx: AuthContext;
  userId: string;
  branch: StaffBranch;
  role: AdminRole;
  can: BranchCapabilities;
}

const branchColumns = {
  id: branches.id,
  slug: branches.slug,
  name: branches.name,
  district: branches.district,
  restaurantId: branches.restaurantId,
  restaurantName: restaurants.name,
  restaurantSlug: restaurants.slug,
  staffChatId: branches.staffChatId,
  staffChatTitle: branches.staffChatTitle,
  bookingVia: branches.bookingVia,
  bookingSettings: branches.bookingSettings,
  hours: branches.hours,
};

function accessFor(ctx: AuthContext, branch: StaffBranch): BranchAccess | null {
  if (!canAccessBranch(ctx, branch)) return null;
  const role = roleAtBranch(ctx, branch);
  if (!role) return null;
  return {
    ctx,
    userId: ctx.user.id,
    branch,
    role,
    can: {
      manage: canManageBranch(ctx, branch),
      editFloor: hasPermission(ctx, branch, "editFloor"),
      seeSpend: hasPermission(ctx, branch, "seeSpend"),
      manageTeam: hasPermission(ctx, branch, "manageTeam"),
    },
  };
}

/**
 * The branch with the user's access, or null when signed out, the slug is
 * unknown, or the user has no role there (callers show one 403 for all, so
 * branch existence does not leak).
 */
export const loadBranchAccess = cache(async (slug: string): Promise<BranchAccess | null> => {
  const ctx = await getAuthContext();
  if (!ctx || !SLUG.test(slug)) return null;
  const [branch] = await db
    .select(branchColumns)
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(eq(branches.slug, slug))
    .limit(1);
  return branch ? accessFor(ctx, branch) : null;
});

/** For Server Actions: same check, keyed by the branch id. */
export async function loadBranchAccessById(branchId: string): Promise<BranchAccess | null> {
  const ctx = await getAuthContext();
  if (!ctx) return null;
  const [branch] = await db
    .select(branchColumns)
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(eq(branches.id, branchId))
    .limit(1);
  return branch ? accessFor(ctx, branch) : null;
}

/** Every branch the user can open, grouped order: restaurant, then branch name. */
export async function listAccessibleBranches(ctx: AuthContext): Promise<BranchSummary[]> {
  const restaurantIds = [
    ...new Set(ctx.memberships.filter((m) => m.status === "active").map((m) => m.restaurantId)),
  ];
  if (restaurantIds.length === 0) return [];

  const rows = await db
    .select({
      id: branches.id,
      slug: branches.slug,
      name: branches.name,
      district: branches.district,
      cuisines: branches.cuisines,
      restaurantId: branches.restaurantId,
      restaurantName: restaurants.name,
    })
    .from(branches)
    .innerJoin(restaurants, eq(restaurants.id, branches.restaurantId))
    .where(and(inArray(branches.restaurantId, restaurantIds)))
    .orderBy(restaurants.name, branches.name);

  return rows
    .filter((row) => {
      const allowed = accessibleBranchIds(ctx, row.restaurantId);
      return allowed === "all" || allowed.includes(row.id);
    })
    .map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      district: row.district,
      cuisines: row.cuisines,
      restaurantName: row.restaurantName,
    }));
}
