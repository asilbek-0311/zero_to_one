import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { getCurrentUser as readCurrentUser } from "@/lib/auth/session";
import type { User } from "@/lib/auth/types";
import { resolveAdminLocale, type AdminLocale } from "@/lib/admin/locales";
import { asPlatformAdmin } from "./guard";

/**
 * Session reads for /platform. `connection()` marks the render as
 * request-time (Cache Components) before the session expiry is compared
 * with the clock.
 */
export const getPlatformUser = cache(async (): Promise<User | null> => {
  await connection();
  return readCurrentUser();
});

/** The signed-in platform admin, or null. Pages and every Server Action call this. */
export async function loadPlatformAdmin(): Promise<User | null> {
  return asPlatformAdmin(await getPlatformUser());
}

export async function getPlatformLocale(): Promise<AdminLocale> {
  return resolveAdminLocale((await getPlatformUser())?.locale);
}
