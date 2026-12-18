import { describe, expect, it } from "vitest";
import {
  accessibleBranchIds,
  assertAllowed,
  canAccessBranch,
  canManageBranch,
  canManageRestaurant,
  ForbiddenError,
  hasPermission,
  isPlatformAdmin,
  roleAtBranch,
  type AuthContext,
  type MembershipGrant,
} from "./permissions";

const R1 = "restaurant-1";
const R2 = "restaurant-2";
const r1a = { id: "branch-1a", restaurantId: R1 };
const r1b = { id: "branch-1b", restaurantId: R1 };
const r2a = { id: "branch-2a", restaurantId: R2 };

const user = { id: "user-1", isPlatformAdmin: false };
const grant = (g: Partial<MembershipGrant> & Pick<MembershipGrant, "role">): MembershipGrant => ({
  restaurantId: R1,
  branchIds: [],
  status: "active",
  ...g,
});
const ctx = (...memberships: MembershipGrant[]): AuthContext => ({ user, memberships });

describe("cross-restaurant isolation", () => {
  it("an owner of one restaurant has no access to another", () => {
    const owner = ctx(grant({ role: "owner" }));
    expect(canAccessBranch(owner, r2a)).toBe(false);
    expect(canManageBranch(owner, r2a)).toBe(false);
    expect(canManageRestaurant(owner, R2)).toBe(false);
    expect(hasPermission(owner, r2a, "seeSpend")).toBe(false);
    expect(accessibleBranchIds(owner, R2)).toEqual([]);
  });

  it("a host with all branches (empty branchIds) is limited to their restaurant", () => {
    const host = ctx(grant({ role: "host" }));
    expect(canAccessBranch(host, r1a)).toBe(true);
    expect(canAccessBranch(host, r1b)).toBe(true);
    expect(canAccessBranch(host, r2a)).toBe(false);
  });

  it("a branch id listed in a membership does not leak into another restaurant", () => {
    // Membership in R1 lists a branch id that actually belongs to R2.
    const confused = ctx(grant({ role: "manager", branchIds: [r2a.id] }));
    expect(canAccessBranch(confused, r2a)).toBe(false);
    expect(canManageBranch(confused, r2a)).toBe(false);
  });

  it("a forged restaurantId on the branch does not match a different branch's restaurant", () => {
    const manager = ctx(grant({ role: "manager", restaurantId: R2, branchIds: [r2a.id] }));
    expect(canAccessBranch(manager, { id: r2a.id, restaurantId: R1 })).toBe(false);
  });

  it("roles in two restaurants stay separate", () => {
    const both = ctx(grant({ role: "host", restaurantId: R1 }), grant({ role: "owner", restaurantId: R2 }));
    expect(canManageBranch(both, r1a)).toBe(false);
    expect(canManageBranch(both, r2a)).toBe(true);
    expect(canManageRestaurant(both, R1)).toBe(false);
    expect(canManageRestaurant(both, R2)).toBe(true);
  });
});

describe("branch scoping", () => {
  it("a host restricted to one branch cannot open the sibling branch", () => {
    const host = ctx(grant({ role: "host", branchIds: [r1a.id] }));
    expect(canAccessBranch(host, r1a)).toBe(true);
    expect(canAccessBranch(host, r1b)).toBe(false);
    expect(accessibleBranchIds(host, R1)).toEqual([r1a.id]);
  });

  it("an owner covers every branch even with a branch list", () => {
    const owner = ctx(grant({ role: "owner", branchIds: [r1a.id] }));
    expect(canManageBranch(owner, r1b)).toBe(true);
    expect(accessibleBranchIds(owner, R1)).toBe("all");
  });

  it("the strongest role at a branch wins", () => {
    const mixed = ctx(grant({ role: "host" }), grant({ role: "manager", branchIds: [r1b.id] }));
    expect(roleAtBranch(mixed, r1a)).toBe("host");
    expect(roleAtBranch(mixed, r1b)).toBe("manager");
    expect(canManageBranch(mixed, r1a)).toBe(false);
    expect(canManageBranch(mixed, r1b)).toBe(true);
  });
});

describe("role levels", () => {
  it("hosts access but do not manage", () => {
    const host = ctx(grant({ role: "host" }));
    expect(canAccessBranch(host, r1a)).toBe(true);
    expect(canManageBranch(host, r1a)).toBe(false);
    expect(canManageRestaurant(host, R1)).toBe(false);
  });

  it("managers manage branches but not the restaurant team", () => {
    const manager = ctx(grant({ role: "manager" }));
    expect(canManageBranch(manager, r1a)).toBe(true);
    expect(canManageRestaurant(manager, R1)).toBe(false);
    expect(hasPermission(manager, r1a, "seeSpend")).toBe(true);
    expect(hasPermission(manager, r1a, "manageTeam")).toBe(false);
  });

  it("hosts do not see spend", () => {
    expect(hasPermission(ctx(grant({ role: "host" })), r1a, "seeSpend")).toBe(false);
  });

  it("owners can do everything in their restaurant", () => {
    const owner = ctx(grant({ role: "owner" }));
    expect(canManageRestaurant(owner, R1)).toBe(true);
    expect(hasPermission(owner, r1a, "manageTeam")).toBe(true);
  });
});

describe("membership status", () => {
  it.each(["invited", "disabled"] as const)("%s memberships grant nothing", (status) => {
    const c = ctx(grant({ role: "owner", status }));
    expect(canAccessBranch(c, r1a)).toBe(false);
    expect(canManageRestaurant(c, R1)).toBe(false);
    expect(accessibleBranchIds(c, R1)).toEqual([]);
  });

  it("no memberships means no access", () => {
    expect(canAccessBranch(ctx(), r1a)).toBe(false);
    expect(roleAtBranch(ctx(), r1a)).toBeNull();
  });
});

describe("platform admin", () => {
  it("is read from the user flag", () => {
    expect(isPlatformAdmin({ id: "x", isPlatformAdmin: true })).toBe(true);
    expect(isPlatformAdmin(user)).toBe(false);
    expect(isPlatformAdmin(null)).toBe(false);
  });

  it("does not implicitly grant restaurant admin access", () => {
    const admin: AuthContext = { user: { id: "a", isPlatformAdmin: true }, memberships: [] };
    expect(canAccessBranch(admin, r1a)).toBe(false);
    expect(canManageRestaurant(admin, R1)).toBe(false);
  });
});

describe("assertAllowed", () => {
  it("throws ForbiddenError when denied", () => {
    expect(() => assertAllowed(false)).toThrow(ForbiddenError);
    expect(() => assertAllowed(true)).not.toThrow();
  });
});
