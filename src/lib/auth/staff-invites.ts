import { and, eq, gt, inArray, isNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "@/db/schema";
import { branches, memberships, restaurants, staffInvites } from "@/db/schema";
import { mergeInviteIntoMembership } from "./membership-merge";
import type { Role } from "./permissions";
import { generateToken, hashToken, isWellFormedToken } from "./tokens";

type Database = NodePgDatabase<typeof schema>;

export const INVITE_PREFIX = "invite_";
/** Staff invites stay valid for 7 days unless accepted or revoked earlier. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function parseInvitePayload(payload: string): string | null {
  if (!payload.startsWith(INVITE_PREFIX)) return null;
  const token = payload.slice(INVITE_PREFIX.length);
  return isWellFormedToken(token) ? token : null;
}

export function inviteDeepLink(botUsername: string, token: string): string {
  return `https://t.me/${encodeURIComponent(botUsername)}?start=${encodeURIComponent(`${INVITE_PREFIX}${token}`)}`;
}

export interface CreateStaffInviteInput {
  restaurantId: string;
  /** Empty = all branches of the restaurant. */
  branchIds?: readonly string[];
  role: Role;
  createdByUserId?: string;
  now?: Date;
}

export interface NewStaffInvite {
  id: string;
  /** Raw token for the Telegram deep link. Never stored. */
  token: string;
  expiresAt: Date;
}

export async function createStaffInvite(db: Database, input: CreateStaffInviteInput): Promise<NewStaffInvite> {
  const now = input.now ?? new Date();
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + INVITE_TTL_MS);
  const branchIds = [...new Set(input.branchIds ?? [])];
  const [row] = await db
    .insert(staffInvites)
    .values({
      tokenHash: hashToken(token),
      restaurantId: input.restaurantId,
      branchIds,
      role: input.role,
      createdByUserId: input.createdByUserId,
      expiresAt,
    })
    .returning({ id: staffInvites.id });
  return { id: row.id, token, expiresAt };
}

export interface StaffInvitePreview {
  id: string;
  restaurantId: string;
  restaurantName: string;
  role: Role;
  branchIds: string[];
  branchNames: string[];
}

/** Look up an open, unexpired staff invite by its raw token. */
export async function previewStaffInvite(
  db: Database,
  { token, now = new Date() }: { token: string; now?: Date },
): Promise<StaffInvitePreview | null> {
  if (!isWellFormedToken(token)) return null;
  const [row] = await db
    .select({
      id: staffInvites.id,
      restaurantId: staffInvites.restaurantId,
      restaurantName: restaurants.name,
      role: staffInvites.role,
      branchIds: staffInvites.branchIds,
    })
    .from(staffInvites)
    .innerJoin(restaurants, eq(restaurants.id, staffInvites.restaurantId))
    .where(
      and(
        eq(staffInvites.tokenHash, hashToken(token)),
        isNull(staffInvites.acceptedAt),
        isNull(staffInvites.revokedAt),
        gt(staffInvites.expiresAt, now),
      ),
    )
    .limit(1);
  if (!row) return null;

  const branchNames =
    row.branchIds.length > 0
      ? (
          await db
            .select({ name: branches.name })
            .from(branches)
            .where(and(eq(branches.restaurantId, row.restaurantId), inArray(branches.id, row.branchIds)))
        ).map((b) => b.name)
      : [];

  return { ...row, branchNames };
}

export type AcceptInviteResult =
  | { ok: true; restaurantId: string; restaurantName: string; role: Role }
  /**
   * `invalid`: expired, revoked, used or unknown. `disabled_member`: the user
   * was disabled in this restaurant and the invite would lower their role; the
   * invite stays open so an owner can re-enable them instead.
   */
  | { ok: false; reason: "invalid" | "disabled_member" };

class InviteRefused extends Error {
  constructor(readonly reason: "invalid" | "disabled_member") {
    super(`Invite refused: ${reason}`);
    this.name = "InviteRefused";
  }
}

/**
 * Atomically claim an open staff invite and create or merge the user's
 * membership in that restaurant. Never lowers privilege (see
 * mergeInviteIntoMembership). Concurrent accepts by the same user are
 * serialised by the unique (user_id, restaurant_id) index: the first insert
 * wins, later ones lock that row and merge into it.
 */
export async function acceptStaffInvite(
  db: Database,
  { inviteId, userId, now = new Date() }: { inviteId: string; userId: string; now?: Date },
): Promise<AcceptInviteResult> {
  try {
    return await db.transaction(async (tx) => {
      const [invite] = await tx
        .update(staffInvites)
        .set({ acceptedByUserId: userId, acceptedAt: now })
        .where(
          and(
            eq(staffInvites.id, inviteId),
            isNull(staffInvites.acceptedAt),
            isNull(staffInvites.revokedAt),
            gt(staffInvites.expiresAt, now),
          ),
        )
        .returning();
      if (!invite) throw new InviteRefused("invalid");

      const [restaurant] = await tx
        .select({ name: restaurants.name })
        .from(restaurants)
        .where(eq(restaurants.id, invite.restaurantId))
        .limit(1);
      if (!restaurant) throw new InviteRefused("invalid");

      const fresh = mergeInviteIntoMembership(null, invite);
      if (!fresh.ok) throw new InviteRefused(fresh.reason);
      const [inserted] = await tx
        .insert(memberships)
        .values({ userId, restaurantId: invite.restaurantId, ...fresh.grant })
        .onConflictDoNothing({ target: [memberships.userId, memberships.restaurantId] })
        .returning({ role: memberships.role });

      let finalRole: Role = inserted?.role ?? invite.role;
      if (!inserted) {
        const [existing] = await tx
          .select()
          .from(memberships)
          .where(and(eq(memberships.userId, userId), eq(memberships.restaurantId, invite.restaurantId)))
          .limit(1)
          .for("update");
        if (!existing) throw new InviteRefused("invalid");
        const merged = mergeInviteIntoMembership(existing, invite);
        if (!merged.ok) throw new InviteRefused(merged.reason);
        await tx.update(memberships).set(merged.grant).where(eq(memberships.id, existing.id));
        finalRole = merged.grant.role;
      }

      return { ok: true as const, restaurantId: invite.restaurantId, restaurantName: restaurant.name, role: finalRole };
    });
  } catch (error) {
    // Throwing rolls the claim back, so a refused invite stays usable.
    if (error instanceof InviteRefused) return { ok: false, reason: error.reason };
    throw error;
  }
}

export async function revokeStaffInvite(
  db: Database,
  { inviteId, restaurantId, now = new Date() }: { inviteId: string; restaurantId: string; now?: Date },
): Promise<boolean> {
  const [row] = await db
    .update(staffInvites)
    .set({ revokedAt: now })
    .where(
      and(
        eq(staffInvites.id, inviteId),
        eq(staffInvites.restaurantId, restaurantId),
        isNull(staffInvites.acceptedAt),
        isNull(staffInvites.revokedAt),
      ),
    )
    .returning({ id: staffInvites.id });
  return Boolean(row);
}
