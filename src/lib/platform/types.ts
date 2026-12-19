/**
 * Serialisable shapes shared by the platform admin's server and client
 * components. No database imports: this file is bundled for the browser.
 */

export const RESTAURANT_STATUSES = ["draft", "published", "hidden"] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const MEMBER_ROLES = ["owner", "manager", "host"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];
export type MemberStatus = "invited" | "active" | "disabled";

export type PlatformErrorCode =
  | "forbidden"
  | "not_found"
  | "invalid"
  | "slug_taken"
  | "not_configured"
  | "table_has_bookings"
  | "has_bookings"
  | "unknown";

export type PlatformResult<T = undefined> = { ok: true; data?: T } | { ok: false; error: PlatformErrorCode };

export interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  status: RestaurantStatus;
  isDemo: boolean;
  branchCount: number;
  ownerCount: number;
  createdAt: number;
}

export interface RestaurantFilters {
  status: RestaurantStatus | null;
  demo: "only" | "hide" | null;
  q: string;
}

export interface CreatedInvite {
  url: string;
  expiresAt: number;
}
