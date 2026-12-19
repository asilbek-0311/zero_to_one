import { isPlatformAdmin, type AuthUser } from "@/lib/auth/permissions";

/**
 * The one authorisation rule of the platform admin: the user loaded from the
 * database (via the session) must have `is_platform_admin`. Restaurant
 * memberships never grant platform access, and platform access is never
 * taken from the request.
 */

export type PlatformGate = "signed_out" | "forbidden" | "allowed";

export function platformGate(user: AuthUser | null | undefined): PlatformGate {
  if (!user) return "signed_out";
  return isPlatformAdmin(user) ? "allowed" : "forbidden";
}

/** Narrow to the admin, or null for anyone else (signed out included). */
export function asPlatformAdmin<U extends AuthUser>(user: U | null | undefined): U | null {
  return user && platformGate(user) === "allowed" ? user : null;
}
