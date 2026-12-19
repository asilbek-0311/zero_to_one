import type { BookingStatus } from "@/db/schema/enums";
import { canAccessBranch, type AuthContext, type BranchRef } from "@/lib/auth/permissions";

/**
 * Who may press staff Accept/Decline (`bk:c` / `bk:d`). Either is enough:
 *
 * 1. `staff_chat`: the button was pressed inside the branch's staff chat
 *    (branch.staffChatId, else TELEGRAM_STAFF_CHAT_ID). For the pilot, anyone
 *    in that Telegram group is trusted to act for the branch, so the group's
 *    membership must be kept to staff.
 * 2. `backup_chat`: the button was pressed inside the central Joyband ops
 *    group (`TELEGRAM_STAFF_CHAT_ID`) on a backup copy of a branch alert.
 * 3. `membership`: the presser is a linked Joyband user with an active
 *    membership that covers the branch at host level or above
 *    (canAccessBranch), wherever the message is.
 */
export type StaffDecision = { allowed: true; via: "staff_chat" | "backup_chat" | "membership" } | { allowed: false };

export interface StaffCallbackCheck {
  /** Chat the pressed message lives in. Undefined for inaccessible messages. */
  chatId: number | undefined;
  /** Resolved primary staff chat for the booking's branch (see resolveStaffChatId). */
  staffChatId: string | null;
  /** Central Joyband ops chat (TELEGRAM_STAFF_CHAT_ID) when distinct from `staffChatId`. */
  backupStaffChatId?: string | null;
  /** The presser's auth context, or null when they are not a Joyband user. */
  auth: AuthContext | null;
  branch: BranchRef;
}

export function decideStaffCallback({ chatId, staffChatId, backupStaffChatId, auth, branch }: StaffCallbackCheck): StaffDecision {
  if (chatId !== undefined && staffChatId !== null && String(chatId) === staffChatId) {
    return { allowed: true, via: "staff_chat" };
  }
  if (chatId !== undefined && backupStaffChatId && String(chatId) === backupStaffChatId) {
    return { allowed: true, via: "backup_chat" };
  }
  if (auth && canAccessBranch(auth, branch)) return { allowed: true, via: "membership" };
  return { allowed: false };
}

export type GuestCancelDecision = "ok" | "not_yours" | "not_cancellable" | "too_late";

export interface GuestCancelCheck {
  /** users.id linked to the booking's guest row. */
  bookingUserId: string | null;
  /** users.id of the presser, or null if they have no account. */
  userId: string | null;
  status: BookingStatus;
  startsAt: Date;
  now: Date;
  cancelCutoffMinutes: number;
}

/** Guests cancel their own requested/confirmed booking up to the branch's cutoff. */
export function decideGuestCancel(check: GuestCancelCheck): GuestCancelDecision {
  if (!check.userId || check.bookingUserId !== check.userId) return "not_yours";
  if (check.status !== "requested" && check.status !== "confirmed") return "not_cancellable";
  const cutoff = check.startsAt.getTime() - check.cancelCutoffMinutes * 60_000;
  return check.now.getTime() > cutoff ? "too_late" : "ok";
}
