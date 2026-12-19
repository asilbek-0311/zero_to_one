import { eq, sql } from "drizzle-orm";
import type { Pool } from "pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { db } from "@/db/client";

/**
 * Authorisation of the owner-facing team Server Actions, run against the test
 * database. Only the framework edges are stubbed: the session (who is signed
 * in), `connection()`, `revalidatePath` and `server-only`. Role checks, branch
 * lookup and membership queries are the real code.
 */
const session = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/db/client", async () => {
  const { openTestDb } = await import("@/lib/auth/test-db");
  const test = openTestDb();
  (globalThis as { __teamTestPool?: Pool }).__teamTestPool = test.pool;
  return { db: test.db };
});
vi.mock("@/lib/auth/session", async () => {
  const { db: testDb } = await import("@/db/client");
  const { users } = await import("@/db/schema");
  const { eq: eqOp } = await import("drizzle-orm");
  const { loadMemberships: load } = await import("@/lib/auth/users");
  const getCurrentUser = async () => {
    if (!session.userId) return null;
    const [user] = await testDb.select().from(users).where(eqOp(users.id, session.userId));
    return user ?? null;
  };
  return {
    getCurrentUser,
    getAuthContext: async () => {
      const user = await getCurrentUser();
      return user ? { user, memberships: await load(testDb, user.id) } : null;
    },
  };
});

const { createStaffInviteAction, revokeStaffInviteAction, setMemberStatusAction } = await import("./team");

let branchId: string;
let otherBranchId: string;
let ownerId: string;
let managerId: string;
let hostMembershipId: string;
let ownerMembershipId: string;
let foreignMembershipId: string;

beforeEach(async () => {
  process.env.TELEGRAM_BOT_USERNAME ??= "joyband_test_bot";
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  const [r1, r2] = await db
    .insert(schema.restaurants)
    .values([
      { name: "Bahor", slug: "team-bahor" },
      { name: "Other", slug: "team-other" },
    ])
    .returning();
  const [b1, b2] = await db
    .insert(schema.branches)
    .values([
      { restaurantId: r1.id, name: "Centre", slug: "team-centre", city: "Tashkent" },
      { restaurantId: r2.id, name: "Far", slug: "team-far", city: "Tashkent" },
    ])
    .returning();
  branchId = b1.id;
  otherBranchId = b2.id;
  const [owner, manager, host, foreign] = await db
    .insert(schema.users)
    .values([{ name: "Owner" }, { name: "Manager" }, { name: "Host" }, { name: "Foreign" }])
    .returning();
  ownerId = owner.id;
  managerId = manager.id;
  const rows = await db
    .insert(schema.memberships)
    .values([
      { userId: owner.id, restaurantId: r1.id, role: "owner", status: "active" },
      { userId: manager.id, restaurantId: r1.id, role: "manager", status: "active" },
      { userId: host.id, restaurantId: r1.id, role: "host", status: "active" },
      { userId: foreign.id, restaurantId: r2.id, role: "host", status: "active" },
    ])
    .returning();
  ownerMembershipId = rows[0].id;
  hostMembershipId = rows[2].id;
  foreignMembershipId = rows[3].id;
  session.userId = null;
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  await (globalThis as { __teamTestPool?: Pool }).__teamTestPool?.end();
});

async function statusOf(membershipId: string) {
  const [row] = await db.select().from(schema.memberships).where(eq(schema.memberships.id, membershipId));
  return row.status;
}

describe("team actions", () => {
  it("lets the owner create an invite", async () => {
    session.userId = ownerId;
    const result = await createStaffInviteAction({ branchId, role: "host" });
    expect(result.ok).toBe(true);
    expect(await db.select().from(schema.staffInvites)).toHaveLength(1);
  });

  it("refuses invites from a manager and from signed-out callers", async () => {
    session.userId = managerId;
    expect(await createStaffInviteAction({ branchId, role: "host" })).toEqual({ ok: false, error: "forbidden" });
    session.userId = null;
    expect(await createStaffInviteAction({ branchId, role: "host" })).toEqual({ ok: false, error: "forbidden" });
    expect(await db.select().from(schema.staffInvites)).toHaveLength(0);
  });

  it("does not let the owner invite another owner from the team screen", async () => {
    session.userId = ownerId;
    const result = await createStaffInviteAction({ branchId, role: "owner" as "manager" });
    expect(result).toEqual({ ok: false, error: "invalid" });
  });

  it("refuses an owner acting on a branch of another restaurant", async () => {
    session.userId = ownerId;
    expect(await createStaffInviteAction({ branchId: otherBranchId, role: "host" })).toEqual({ ok: false, error: "forbidden" });
  });

  it("lets the owner disable and re-enable a host", async () => {
    session.userId = ownerId;
    expect(await setMemberStatusAction({ branchId, membershipId: hostMembershipId, status: "disabled" })).toEqual({ ok: true });
    expect(await statusOf(hostMembershipId)).toBe("disabled");
    expect(await setMemberStatusAction({ branchId, membershipId: hostMembershipId, status: "active" })).toEqual({ ok: true });
    expect(await statusOf(hostMembershipId)).toBe("active");
  });

  it("refuses a cross-restaurant membership change", async () => {
    session.userId = ownerId;
    const result = await setMemberStatusAction({ branchId, membershipId: foreignMembershipId, status: "disabled" });
    expect(result).toEqual({ ok: false, error: "not_found" });
    expect(await statusOf(foreignMembershipId)).toBe("active");
  });

  it("refuses owner targets, including the caller themselves", async () => {
    session.userId = ownerId;
    expect(await setMemberStatusAction({ branchId, membershipId: ownerMembershipId, status: "disabled" })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await statusOf(ownerMembershipId)).toBe("active");
  });

  it("refuses membership changes by a manager", async () => {
    session.userId = managerId;
    expect(await setMemberStatusAction({ branchId, membershipId: hostMembershipId, status: "disabled" })).toEqual({
      ok: false,
      error: "forbidden",
    });
    expect(await statusOf(hostMembershipId)).toBe("active");
  });

  it("refuses invite revocation by a manager", async () => {
    session.userId = ownerId;
    await createStaffInviteAction({ branchId, role: "host" });
    const [invite] = await db.select().from(schema.staffInvites);
    session.userId = managerId;
    expect(await revokeStaffInviteAction({ branchId, inviteId: invite.id })).toEqual({ ok: false, error: "forbidden" });
    session.userId = ownerId;
    expect(await revokeStaffInviteAction({ branchId, inviteId: invite.id })).toEqual({ ok: true });
  });

});
