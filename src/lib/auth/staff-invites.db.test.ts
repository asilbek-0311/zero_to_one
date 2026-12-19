import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { acceptStaffInvite, createStaffInvite, INVITE_TTL_MS } from "./staff-invites";
import { openTestDb } from "./test-db";
import { upsertTelegramUser } from "./users";

const { pool, db } = openTestDb();
const NOW = new Date("2027-01-15T12:00:00Z");

let restaurantId: string;
let branchA: string;
let branchB: string;
let userId: string;

type MembershipInsert = typeof schema.memberships.$inferInsert;

beforeEach(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  const [r] = await db.insert(schema.restaurants).values({ name: "Bahor", slug: "bahor" }).returning();
  restaurantId = r.id;
  const [a, b] = await db
    .insert(schema.branches)
    .values([
      { restaurantId, name: "A", slug: "bahor-a", city: "Tashkent" },
      { restaurantId, name: "B", slug: "bahor-b", city: "Tashkent" },
    ])
    .returning();
  branchA = a.id;
  branchB = b.id;
  userId = (await upsertTelegramUser(db, { telegramId: 7001, firstName: "Staff" })).id;
});

afterAll(async () => {
  await db.execute(sql`TRUNCATE restaurants, users CASCADE`);
  await pool.end();
});

async function seedMembership(values: Omit<MembershipInsert, "userId" | "restaurantId">) {
  await db.insert(schema.memberships).values({ userId, restaurantId, ...values });
}

async function membershipRows() {
  return db
    .select()
    .from(schema.memberships)
    .where(and(eq(schema.memberships.userId, userId), eq(schema.memberships.restaurantId, restaurantId)));
}

async function invite(role: "owner" | "manager" | "host", branchIds: string[] = []) {
  return createStaffInvite(db, { restaurantId, role, branchIds, now: NOW });
}

async function inviteRow(id: string) {
  const [row] = await db.select().from(schema.staffInvites).where(eq(schema.staffInvites.id, id));
  return row;
}

describe("acceptStaffInvite", () => {
  it("creates an active membership for a new member", async () => {
    const inv = await invite("host", [branchA]);
    const result = await acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, role: "host", restaurantName: "Bahor" });
    const [m] = await membershipRows();
    expect(m).toMatchObject({ role: "host", branchIds: [branchA], status: "active" });
  });

  it("does not demote an active manager who accepts a host invite", async () => {
    await seedMembership({ role: "manager", branchIds: [], status: "active" });
    const inv = await invite("host", [branchA]);
    const result = await acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, role: "manager" });
    const rows = await membershipRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ role: "manager", branchIds: [], status: "active" });
  });

  it("keeps an invited owner as owner when a manager invite is accepted", async () => {
    await seedMembership({ role: "owner", branchIds: [], status: "invited" });
    const inv = await invite("manager", [branchA]);
    const result = await acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, role: "owner" });
    const [m] = await membershipRows();
    expect(m).toMatchObject({ role: "owner", branchIds: [], status: "active" });
  });

  it("refuses a lower-role invite for a disabled owner and leaves the invite open", async () => {
    await seedMembership({ role: "owner", branchIds: [], status: "disabled" });
    const inv = await invite("manager");
    const result = await acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW });
    expect(result).toEqual({ ok: false, reason: "disabled_member" });
    const [m] = await membershipRows();
    expect(m).toMatchObject({ role: "owner", status: "disabled" });
    expect((await inviteRow(inv.id)).acceptedAt).toBeNull();
  });

  it("upgrades a host to manager and unions branches", async () => {
    await seedMembership({ role: "host", branchIds: [branchA], status: "active" });
    const inv = await invite("manager", [branchB]);
    const result = await acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW });
    expect(result).toMatchObject({ ok: true, role: "manager" });
    const [m] = await membershipRows();
    expect(m.role).toBe("manager");
    expect([...m.branchIds].sort()).toEqual([branchA, branchB].sort());
  });

  it("refuses expired invites", async () => {
    const inv = await invite("host");
    const later = new Date(NOW.getTime() + INVITE_TTL_MS + 1);
    expect(await acceptStaffInvite(db, { inviteId: inv.id, userId, now: later })).toEqual({ ok: false, reason: "invalid" });
    expect(await membershipRows()).toHaveLength(0);
  });

  it("creates exactly one membership when the same invite is accepted concurrently", async () => {
    const inv = await invite("host");
    const results = await Promise.all(
      Array.from({ length: 5 }, () => acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await membershipRows()).toHaveLength(1);
  });

  it("creates exactly one membership when different invites are accepted concurrently", async () => {
    const invites = await Promise.all([invite("host", [branchA]), invite("manager", [branchB]), invite("host")]);
    const results = await Promise.all(
      invites.map((inv) => acceptStaffInvite(db, { inviteId: inv.id, userId, now: NOW })),
    );
    expect(results.every((r) => r.ok)).toBe(true);
    const rows = await membershipRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ role: "manager", branchIds: [], status: "active" });
  });

  it("rejects a duplicate membership row at the database level", async () => {
    await seedMembership({ role: "host", status: "active" });
    await expect(seedMembership({ role: "manager", status: "active" })).rejects.toThrow();
  });
});
