import "server-only";
import { revalidatePath, updateTag } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import type { User } from "@/lib/auth/types";
import { branchTag, RESTAURANTS_TAG } from "@/lib/restaurants/queries";
import { asPlatformAdmin } from "../guard";
import type { PlatformErrorCode, PlatformResult } from "../types";

/** Re-read the session user from the database and require `is_platform_admin`. */
export async function requirePlatformAdmin(): Promise<User | null> {
  return asPlatformAdmin(await getCurrentUser());
}

const UNIQUE_VIOLATION = "23505";

function pgCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  // Drizzle wraps driver errors; the pg error is the cause.
  return "cause" in error ? pgCode(error.cause) : undefined;
}

export function isUniqueViolation(error: unknown): boolean {
  return pgCode(error) === UNIQUE_VIOLATION;
}

export function result(error: PlatformErrorCode): PlatformResult<never> {
  return { ok: false, error };
}

/** Log the error type and Postgres code only: messages can carry personal data. */
export function fail(error: unknown, where: string): PlatformResult<never> {
  if (isUniqueViolation(error)) return result("slug_taken");
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`[platform] ${where} failed`, { name, pgCode: pgCode(error) });
  return result("unknown");
}

/** Server Actions only. Expire the public listing (and branch pages) now, then refresh /platform. */
export function revalidatePublic(branchSlugs: readonly string[] = []): void {
  updateTag(RESTAURANTS_TAG);
  for (const slug of new Set(branchSlugs)) updateTag(branchTag(slug));
  revalidatePath("/platform", "layout");
}
