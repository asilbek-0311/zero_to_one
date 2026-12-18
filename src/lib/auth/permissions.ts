import type { memberships, RolePermissions, users } from "@/db/schema";

/**
 * Every authorisation decision for the admin lives here (SPEC 3). Call these
 * on the server in each Server Action and route handler; never trust the UI.
 *
 * Rules:
 * - Only `active` memberships count.
 * - A membership only ever grants access inside its own restaurant. Callers
 *   must pass the branch's real `restaurantId` loaded from the database, never
 *   one taken from the request.
 * - Owners cover every branch of their restaurant. For managers and hosts,
 *   empty `branchIds` means all branches of that restaurant.
 * - Platform admin is a separate capability (`/platform`). It does not grant
 *   admin access to restaurants through these branch/restaurant checks.
 * - Per-restaurant permission toggles come later (SPEC-MVP 1); the MVP uses
 *   the fixed defaults in ROLE_DEFAULTS.
 */

export type Role = (typeof memberships.$inferSelect)["role"];
export type Permission = keyof RolePermissions;

export type AuthUser = Pick<typeof users.$inferSelect, "id" | "isPlatformAdmin">;
export type MembershipGrant = Pick<typeof memberships.$inferSelect, "restaurantId" | "branchIds" | "role" | "status">;

export interface AuthContext {
  user: AuthUser;
  memberships: readonly MembershipGrant[];
}

/** A branch as loaded from the database. */
export interface BranchRef {
  id: string;
  restaurantId: string;
}

const ROLE_RANK: Record<Role, number> = { host: 1, manager: 2, owner: 3 };

export const ROLE_DEFAULTS: Readonly<Record<Role, Readonly<RolePermissions>>> = {
  owner: { seeSpend: true, reports: true, editFloor: true, manageTeam: true, deposits: true },
  manager: { seeSpend: true, reports: true, editFloor: true, manageTeam: false, deposits: false },
  host: { seeSpend: false, reports: false, editFloor: false, manageTeam: false, deposits: false },
};

export function isPlatformAdmin(user: AuthUser | null | undefined): boolean {
  return user?.isPlatformAdmin === true;
}

function coversBranch(grant: MembershipGrant, branch: BranchRef): boolean {
  if (grant.status !== "active" || grant.restaurantId !== branch.restaurantId) return false;
  return grant.role === "owner" || grant.branchIds.length === 0 || grant.branchIds.includes(branch.id);
}

function highest(roles: Role[]): Role | null {
  return roles.reduce<Role | null>((best, role) => (best === null || ROLE_RANK[role] > ROLE_RANK[best] ? role : best), null);
}

/** The user's strongest role at this branch, or null when they have none. */
export function roleAtBranch(ctx: AuthContext, branch: BranchRef): Role | null {
  return highest(ctx.memberships.filter((m) => coversBranch(m, branch)).map((m) => m.role));
}

/** The user's strongest active role in this restaurant (any branch), or null. */
export function roleInRestaurant(ctx: AuthContext, restaurantId: string): Role | null {
  return highest(
    ctx.memberships.filter((m) => m.status === "active" && m.restaurantId === restaurantId).map((m) => m.role),
  );
}

function atLeast(role: Role | null, min: Role): boolean {
  return role !== null && ROLE_RANK[role] >= ROLE_RANK[min];
}

/** Host-level work: floor screen, accept/decline, seat, walk-ins, guest notes. */
export function canAccessBranch(ctx: AuthContext, branch: BranchRef): boolean {
  return atLeast(roleAtBranch(ctx, branch), "host");
}

/** Manager-level work: branch settings, floor plan editor, reports. */
export function canManageBranch(ctx: AuthContext, branch: BranchRef): boolean {
  return atLeast(roleAtBranch(ctx, branch), "manager");
}

/** Owner-level work across the whole restaurant: team, permissions, overview. */
export function canManageRestaurant(ctx: AuthContext, restaurantId: string): boolean {
  return roleInRestaurant(ctx, restaurantId) === "owner";
}

/** A single toggle (SPEC 3) at a branch, using the fixed MVP role defaults. */
export function hasPermission(ctx: AuthContext, branch: BranchRef, permission: Permission): boolean {
  const role = roleAtBranch(ctx, branch);
  return role !== null && ROLE_DEFAULTS[role][permission];
}

/** Branch ids of one restaurant the user can open, or "all" when unrestricted. */
export function accessibleBranchIds(ctx: AuthContext, restaurantId: string): "all" | string[] {
  const grants = ctx.memberships.filter((m) => m.status === "active" && m.restaurantId === restaurantId);
  if (grants.some((m) => m.role === "owner" || m.branchIds.length === 0)) return "all";
  return [...new Set(grants.flatMap((m) => m.branchIds))];
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/** Throw unless `allowed`. Use at the top of Server Actions and route handlers. */
export function assertAllowed(allowed: boolean, message?: string): asserts allowed {
  if (!allowed) throw new ForbiddenError(message);
}
