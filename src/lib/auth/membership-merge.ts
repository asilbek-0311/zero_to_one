import type { Role } from "./permissions";

type MembershipStatus = "invited" | "active" | "disabled";

export interface MembershipGrantShape {
  role: Role;
  /** Empty = all branches of the restaurant. */
  branchIds: readonly string[];
  status: MembershipStatus;
}

export interface InviteGrant {
  role: Role;
  branchIds: readonly string[];
}

export type MergeResult =
  | { ok: true; grant: { role: Role; branchIds: string[]; status: "active" } }
  /** The member was disabled and the invite would give them a lower role. */
  | { ok: false; reason: "disabled_member" };

const ROLE_RANK: Record<Role, number> = { host: 1, manager: 2, owner: 3 };

export function higherRole(a: Role, b: Role): Role {
  return ROLE_RANK[a] >= ROLE_RANK[b] ? a : b;
}

/** Union of two branch scopes where an empty list means "all branches". */
export function unionBranchIds(a: readonly string[], b: readonly string[]): string[] {
  if (a.length === 0 || b.length === 0) return [];
  return [...new Set([...a, ...b])];
}

/**
 * How accepting an invite changes a user's membership in that restaurant.
 * An invite never lowers privilege: the higher role wins and branch scopes are
 * unioned. A disabled member is only reactivated when the invite's role is at
 * least their old one; then the invite's grant applies as a fresh grant.
 */
export function mergeInviteIntoMembership(existing: MembershipGrantShape | null, invite: InviteGrant): MergeResult {
  const inviteBranches = [...new Set(invite.branchIds)];
  if (!existing) return { ok: true, grant: { role: invite.role, branchIds: inviteBranches, status: "active" } };

  if (existing.status === "disabled") {
    if (ROLE_RANK[invite.role] < ROLE_RANK[existing.role]) return { ok: false, reason: "disabled_member" };
    return { ok: true, grant: { role: invite.role, branchIds: inviteBranches, status: "active" } };
  }

  return {
    ok: true,
    grant: {
      role: higherRole(existing.role, invite.role),
      branchIds: unionBranchIds(existing.branchIds, inviteBranches),
      status: "active",
    },
  };
}
