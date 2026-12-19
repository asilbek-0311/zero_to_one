"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { db } from "@/db/client";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { ADMIN_LOCALE_COOKIE, ADMIN_LOCALES } from "../i18n";
import type { ActionResult } from "../types";
import { fail, invalid } from "./shared";

const localeInput = z.enum(ADMIN_LOCALES);

/**
 * The signed-in user's own interface language (also used for their Telegram
 * messages). Before sign-in it is kept in a cookie for the sign-in screen.
 */
export async function setMyLocale(locale: string): Promise<ActionResult> {
  const parsed = localeInput.safeParse(locale);
  if (!parsed.success) return invalid();
  const user = await getCurrentUser();
  if (!user) {
    const store = await cookies();
    store.set(ADMIN_LOCALE_COOKIE, parsed.data, {
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 365,
    });
    revalidatePath("/admin", "layout");
    revalidatePath("/platform", "layout");
    return { ok: true };
  }
  try {
    await db.update(users).set({ locale: parsed.data }).where(eq(users.id, user.id));
  } catch (error) {
    return fail(error, "setMyLocale");
  }
  revalidatePath("/admin", "layout");
  revalidatePath("/platform", "layout");
  return { ok: true };
}
