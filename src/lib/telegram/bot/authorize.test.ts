import { describe, expect, it } from "vitest";
import type { AuthContext, MembershipGrant } from "@/lib/auth/permissions";
import { decideGuestCancel, decideStaffCallback } from "./authorize";

const branch = { id: "b1", restaurantId: "r1" };
const ctx = (...memberships: MembershipGrant[]): AuthContext => ({ user: { id: "u1", isPlatformAdmin: false }, memberships });
const grant = (over: Partial<MembershipGrant> = {}): MembershipGrant => ({
  restaurantId: "r1",
  branchIds: [],
  role: "host",
  status: "active",
  ...over,
});

describe("decideStaffCallback", () => {
  it("allows presses inside the configured staff chat", () => {
    expect(decideStaffCallback({ chatId: -1001, staffChatId: "-1001", auth: null, branch })).toEqual({ allowed: true, via: "staff_chat" });
  });

  it("allows presses inside the backup Joyband ops chat", () => {
    expect(
      decideStaffCallback({ chatId: -1009, staffChatId: "-1001", backupStaffChatId: "-1009", auth: null, branch }),
    ).toEqual({ allowed: true, via: "backup_chat" });
    expect(
      decideStaffCallback({ chatId: -2002, staffChatId: "-1001", backupStaffChatId: "-1009", auth: null, branch }),
    ).toEqual({ allowed: false });
  });

  it("allows a linked member of the branch anywhere", () => {
    expect(decideStaffCallback({ chatId: 42, staffChatId: "-1001", auth: ctx(grant()), branch })).toEqual({ allowed: true, via: "membership" });
    expect(decideStaffCallback({ chatId: undefined, staffChatId: null, auth: ctx(grant({ role: "owner", branchIds: ["other"] })), branch }).allowed).toBe(true);
  });

  it("denies other chats, strangers, other restaurants, other branches and inactive members", () => {
    expect(decideStaffCallback({ chatId: -2002, staffChatId: "-1001", auth: null, branch }).allowed).toBe(false);
    expect(decideStaffCallback({ chatId: -1001, staffChatId: null, auth: null, branch }).allowed).toBe(false);
    expect(decideStaffCallback({ chatId: 42, staffChatId: "-1001", auth: ctx(grant({ restaurantId: "r2" })), branch }).allowed).toBe(false);
    expect(decideStaffCallback({ chatId: 42, staffChatId: "-1001", auth: ctx(grant({ branchIds: ["b2"] })), branch }).allowed).toBe(false);
    expect(decideStaffCallback({ chatId: 42, staffChatId: "-1001", auth: ctx(grant({ status: "invited" })), branch }).allowed).toBe(false);
  });

  it("does not let platform admins act through the bot without a membership", () => {
    const admin: AuthContext = { user: { id: "a", isPlatformAdmin: true }, memberships: [] };
    expect(decideStaffCallback({ chatId: 42, staffChatId: "-1001", auth: admin, branch }).allowed).toBe(false);
  });
});

describe("decideGuestCancel", () => {
  const startsAt = new Date("2027-01-15T14:00:00Z");
  const base = { bookingUserId: "u1", userId: "u1", status: "confirmed" as const, startsAt, cancelCutoffMinutes: 120 };

  it("allows the owner before the cutoff, up to the exact cutoff", () => {
    expect(decideGuestCancel({ ...base, now: new Date("2027-01-15T11:00:00Z") })).toBe("ok");
    expect(decideGuestCancel({ ...base, now: new Date("2027-01-15T12:00:00Z") })).toBe("ok");
  });

  it("refuses after the cutoff", () => {
    expect(decideGuestCancel({ ...base, now: new Date("2027-01-15T12:00:01Z") })).toBe("too_late");
  });

  it("refuses other people's and finished bookings", () => {
    const now = new Date("2027-01-14T00:00:00Z");
    expect(decideGuestCancel({ ...base, userId: "u2", now })).toBe("not_yours");
    expect(decideGuestCancel({ ...base, userId: null, now })).toBe("not_yours");
    expect(decideGuestCancel({ ...base, bookingUserId: null, now })).toBe("not_yours");
    expect(decideGuestCancel({ ...base, status: "seated", now })).toBe("not_cancellable");
    expect(decideGuestCancel({ ...base, status: "requested", now })).toBe("ok");
  });
});
