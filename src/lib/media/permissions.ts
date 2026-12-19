import type { AdminRole } from "@/lib/admin/types";
import type { ImageKind } from "./rules";

/**
 * Who may change a branch's images. Inputs come from the database (the
 * session user and the user's role at the branch the image belongs to),
 * never from the request.
 *
 * - Platform admins: every kind, every branch.
 * - Owners and managers of the branch (manage or editFloor capability):
 *   cover, photos and menu of that branch.
 * - The restaurant logo is brand-wide: owners only (and platform admins).
 * - Hosts and outsiders: nothing.
 */

export interface MediaActor {
  isPlatformAdmin: boolean;
  /** The user's role at the branch, null when they have none. */
  role: AdminRole | null;
  can: { manage: boolean; editFloor: boolean } | null;
}

export function canEditBranchImage(actor: MediaActor, kind: ImageKind): boolean {
  if (actor.isPlatformAdmin) return true;
  if (!actor.role || !actor.can) return false;
  if (kind === "logo") return actor.role === "owner";
  return actor.can.manage || actor.can.editFloor;
}
