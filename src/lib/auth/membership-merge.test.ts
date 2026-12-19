import { describe, expect, it } from "vitest";
import { mergeInviteIntoMembership, unionBranchIds } from "./membership-merge";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

describe("unionBranchIds", () => {
  it("treats an empty list as all branches", () => {
    expect(unionBranchIds([], [A])).toEqual([]);
    expect(unionBranchIds([A], [])).toEqual([]);
  });

  it("unions and dedupes explicit branch lists", () => {
    expect(unionBranchIds([A], [B, A])).toEqual([A, B]);
  });
});

describe("mergeInviteIntoMembership", () => {
  it("creates an active grant when there is no membership", () => {
    expect(mergeInviteIntoMembership(null, { role: "host", branchIds: [A] })).toEqual({
      ok: true,
      grant: { role: "host", branchIds: [A], status: "active" },
    });
  });

  it("keeps an active manager's role when a host invite is accepted", () => {
    const merged = mergeInviteIntoMembership(
      { role: "manager", branchIds: [], status: "active" },
      { role: "host", branchIds: [A] },
    );
    expect(merged).toEqual({ ok: true, grant: { role: "manager", branchIds: [], status: "active" } });
  });

  it("upgrades a host to manager and unions branches", () => {
    const merged = mergeInviteIntoMembership(
      { role: "host", branchIds: [A], status: "active" },
      { role: "manager", branchIds: [B] },
    );
    expect(merged).toEqual({ ok: true, grant: { role: "manager", branchIds: [A, B], status: "active" } });
  });

  it("keeps an invited owner as owner and activates them", () => {
    const merged = mergeInviteIntoMembership(
      { role: "owner", branchIds: [], status: "invited" },
      { role: "manager", branchIds: [A] },
    );
    expect(merged).toEqual({ ok: true, grant: { role: "owner", branchIds: [], status: "active" } });
  });

  it("refuses to reactivate a disabled owner with a lower role", () => {
    const merged = mergeInviteIntoMembership(
      { role: "owner", branchIds: [], status: "disabled" },
      { role: "manager", branchIds: [] },
    );
    expect(merged).toEqual({ ok: false, reason: "disabled_member" });
  });

  it("reactivates a disabled member with the invite's grant when the role is not lowered", () => {
    const merged = mergeInviteIntoMembership(
      { role: "host", branchIds: [A, B], status: "disabled" },
      { role: "manager", branchIds: [A] },
    );
    expect(merged).toEqual({ ok: true, grant: { role: "manager", branchIds: [A], status: "active" } });
  });

  it("reactivates a disabled member on an equal-role invite", () => {
    const merged = mergeInviteIntoMembership(
      { role: "host", branchIds: [A], status: "disabled" },
      { role: "host", branchIds: [B] },
    );
    expect(merged).toEqual({ ok: true, grant: { role: "host", branchIds: [B], status: "active" } });
  });
});
